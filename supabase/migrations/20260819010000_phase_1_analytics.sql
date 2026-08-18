create table public.redirect_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  content_id uuid,
  campaign_id uuid,
  slug text not null unique check (slug ~ '^[a-zA-Z0-9-]{1,120}$'),
  target_url text not null check (target_url ~ '^https?://'),
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  event_id uuid not null,
  session_id text,
  anonymous_id text,
  event_name text not null check (event_name in (
    'page_view',
    'tool_start',
    'tool_complete',
    'result_view',
    'share_click',
    'redirect_click'
  )),
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  page_url text check (page_url is null or page_url ~ '^https?://'),
  referrer text check (referrer is null or referrer ~ '^https?://'),
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  redirect_slug text,
  device_type text check (device_type is null or device_type in ('desktop', 'mobile', 'tablet', 'unknown')),
  country_code char(2) check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  properties jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (site_id, event_id)
);

create table public.analytics_daily_rollups (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  date date not null,
  dimension_type text not null,
  dimension_value text not null,
  visitors bigint not null default 0,
  sessions bigint not null default 0,
  pageviews bigint not null default 0,
  completions bigint not null default 0,
  shares bigint not null default 0,
  outbound_clicks bigint not null default 0,
  revenue numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (site_id, date, dimension_type, dimension_value)
);

create table private.rate_limit_buckets (
  bucket_key text primary key,
  window_start timestamptz not null,
  count integer not null check (count >= 0),
  updated_at timestamptz not null default now()
);

create index idx_redirect_links_slug on public.redirect_links(slug) where active = true;
create index idx_analytics_events_site_time on public.analytics_events(site_id, occurred_at desc);
create index idx_analytics_events_campaign on public.analytics_events(site_id, utm_campaign, occurred_at desc);
create index idx_analytics_events_workspace_time on public.analytics_events(workspace_id, occurred_at desc);
create index idx_analytics_rollups_workspace_date on public.analytics_daily_rollups(workspace_id, date desc);

create trigger set_analytics_daily_rollups_updated_at
before update on public.analytics_daily_rollups
for each row execute function public.set_updated_at();

alter table public.redirect_links enable row level security;
alter table public.analytics_events enable row level security;
alter table public.analytics_daily_rollups enable row level security;
alter table private.rate_limit_buckets enable row level security;

create policy "workspace members can read redirect links"
on public.redirect_links
for select
to authenticated
using (private.has_workspace_role(workspace_id, array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]));

create policy "editors can manage redirect links"
on public.redirect_links
for all
to authenticated
using (private.has_workspace_role(workspace_id, array['OWNER','ADMIN','EDITOR']::public.workspace_role[]))
with check (private.has_workspace_role(workspace_id, array['OWNER','ADMIN','EDITOR']::public.workspace_role[]));

create policy "workspace members can read analytics events"
on public.analytics_events
for select
to authenticated
using (private.has_workspace_role(workspace_id, array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]));

create policy "workspace members can read analytics rollups"
on public.analytics_daily_rollups
for select
to authenticated
using (private.has_workspace_role(workspace_id, array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]));

create or replace function public.consume_rate_limit(
  bucket_key text,
  window_started_at timestamptz,
  max_count integer
)
returns boolean
language plpgsql
security definer
set search_path = public, private
as $$
declare
  current_count integer;
begin
  insert into private.rate_limit_buckets(bucket_key, window_start, count)
  values (bucket_key, window_started_at, 1)
  on conflict (bucket_key)
  do update set
    window_start = case
      when private.rate_limit_buckets.window_start = window_started_at then private.rate_limit_buckets.window_start
      else window_started_at
    end,
    count = case
      when private.rate_limit_buckets.window_start = window_started_at then private.rate_limit_buckets.count + 1
      else 1
    end,
    updated_at = now()
  returning count into current_count;

  return current_count <= max_count;
end;
$$;

create or replace function public.rollup_analytics_daily(target_date date)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.analytics_daily_rollups(
    workspace_id,
    site_id,
    date,
    dimension_type,
    dimension_value,
    visitors,
    sessions,
    pageviews,
    completions,
    shares,
    outbound_clicks,
    revenue
  )
  select
    workspace_id,
    site_id,
    target_date,
    'site',
    'all',
    count(distinct anonymous_id) filter (where anonymous_id is not null),
    count(distinct session_id) filter (where session_id is not null),
    count(*) filter (where event_name = 'page_view'),
    count(*) filter (where event_name = 'tool_complete'),
    count(*) filter (where event_name = 'share_click'),
    count(*) filter (where event_name in ('redirect_click')),
    0
  from public.analytics_events
  where occurred_at >= target_date::timestamptz
    and occurred_at < (target_date + 1)::timestamptz
  group by workspace_id, site_id
  on conflict (site_id, date, dimension_type, dimension_value)
  do update set
    visitors = excluded.visitors,
    sessions = excluded.sessions,
    pageviews = excluded.pageviews,
    completions = excluded.completions,
    shares = excluded.shares,
    outbound_clicks = excluded.outbound_clicks,
    revenue = excluded.revenue,
    updated_at = now();
$$;

create or replace function public.delete_expired_analytics_events(retain_days integer default 90)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from public.analytics_events
  where received_at < now() - make_interval(days => retain_days);

  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.consume_rate_limit(text, timestamptz, integer) from public;
revoke all on function public.rollup_analytics_daily(date) from public;
revoke all on function public.delete_expired_analytics_events(integer) from public;
grant execute on function public.consume_rate_limit(text, timestamptz, integer) to service_role;
grant execute on function public.rollup_analytics_daily(date) to service_role;
grant execute on function public.delete_expired_analytics_events(integer) to service_role;

grant select, insert, update, delete on public.redirect_links to authenticated;
grant select on public.analytics_events to authenticated;
grant select on public.analytics_daily_rollups to authenticated;
