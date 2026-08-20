alter function public.set_updated_at() set search_path = '';
alter function private.has_workspace_role(uuid, public.workspace_role[]) set search_path = '';

revoke all on function public.set_updated_at() from public, anon, authenticated;

drop policy if exists "owners can manage members" on public.workspace_members;

create policy "owners can add members"
on public.workspace_members
for insert
to authenticated
with check (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER']::public.workspace_role[]
  ))
);

create policy "owners can update members"
on public.workspace_members
for update
to authenticated
using (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER']::public.workspace_role[]
  ))
)
with check (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER']::public.workspace_role[]
  ))
);

create policy "owners can remove members"
on public.workspace_members
for delete
to authenticated
using (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER']::public.workspace_role[]
  ))
);

drop policy if exists "editors can update sites" on public.sites;

create policy "admins can update sites"
on public.sites
for update
to authenticated
using (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN']::public.workspace_role[]
  ))
)
with check (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN']::public.workspace_role[]
  ))
);

drop policy if exists "workspace members can append audit logs" on public.audit_logs;

drop policy if exists "editors can manage redirect links" on public.redirect_links;

create policy "editors can create redirect links"
on public.redirect_links
for insert
to authenticated
with check (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN','EDITOR']::public.workspace_role[]
  ))
);

create policy "editors can update redirect links"
on public.redirect_links
for update
to authenticated
using (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN','EDITOR']::public.workspace_role[]
  ))
)
with check (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN','EDITOR']::public.workspace_role[]
  ))
);

create policy "editors can delete redirect links"
on public.redirect_links
for delete
to authenticated
using (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN','EDITOR']::public.workspace_role[]
  ))
);

alter policy "workspace members can read workspaces"
on public.workspaces
using (
  (select private.has_workspace_role(
    id,
    array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]
  ))
);

alter policy "owners can update workspaces"
on public.workspaces
using (
  (select private.has_workspace_role(id, array['OWNER']::public.workspace_role[]))
)
with check (
  (select private.has_workspace_role(id, array['OWNER']::public.workspace_role[]))
);

alter policy "workspace members can read members"
on public.workspace_members
using (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]
  ))
);

alter policy "workspace members can read sites"
on public.sites
using (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]
  ))
);

alter policy "admins can create sites"
on public.sites
with check (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN']::public.workspace_role[]
  ))
);

alter policy "owners can delete archived sites"
on public.sites
using (
  status = 'ARCHIVED'
  and (select private.has_workspace_role(
    workspace_id,
    array['OWNER']::public.workspace_role[]
  ))
);

alter policy "admins can read audit logs"
on public.audit_logs
using (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN']::public.workspace_role[]
  ))
);

alter policy "workspace members can read redirect links"
on public.redirect_links
using (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]
  ))
);

alter policy "workspace members can read analytics events"
on public.analytics_events
using (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]
  ))
);

alter policy "workspace members can read analytics rollups"
on public.analytics_daily_rollups
using (
  (select private.has_workspace_role(
    workspace_id,
    array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]
  ))
);

revoke update on public.workspaces from authenticated;
grant update (name, slug) on public.workspaces to authenticated;

revoke update on public.workspace_members from authenticated;
grant update (role) on public.workspace_members to authenticated;

revoke update on public.sites from authenticated;
grant update (
  name,
  domain,
  category,
  locale,
  timezone,
  status,
  allowed_origins,
  repository_path,
  vercel_project_id,
  analytics_enabled,
  marketing_enabled,
  metadata
) on public.sites to authenticated;

revoke insert on public.audit_logs from authenticated;

revoke update on public.redirect_links from authenticated;
grant update (
  target_url,
  utm_source,
  utm_medium,
  utm_campaign,
  utm_content,
  active,
  expires_at
) on public.redirect_links to authenticated;

alter table public.sites
  add constraint sites_id_workspace_id_key unique (id, workspace_id);

alter table public.redirect_links
  add constraint redirect_links_site_workspace_fkey
  foreign key (site_id, workspace_id)
  references public.sites(id, workspace_id)
  on delete cascade;

alter table public.analytics_events
  add constraint analytics_events_site_workspace_fkey
  foreign key (site_id, workspace_id)
  references public.sites(id, workspace_id)
  on delete cascade;

alter table public.analytics_daily_rollups
  add constraint analytics_rollups_site_workspace_fkey
  foreign key (site_id, workspace_id)
  references public.sites(id, workspace_id)
  on delete cascade;

alter table public.redirect_links
  drop constraint redirect_links_target_url_check;

alter table public.redirect_links
  add constraint redirect_links_target_url_check
  check (target_url ~ '^https?://[^[:space:]]+$');

alter table public.analytics_events
  drop constraint analytics_events_event_name_check;

alter table public.analytics_events
  add constraint analytics_events_event_name_check
  check (
    event_name = any (array[
      'page_view',
      'session_start',
      'tool_start',
      'tool_complete',
      'result_view',
      'share_click',
      'outbound_click',
      'ad_impression',
      'affiliate_click',
      'purchase',
      'error',
      'redirect_click'
    ])
    or event_name ~ '^custom\.[a-z0-9][a-z0-9_.-]{0,79}$'
  );

alter table public.analytics_events
  add constraint analytics_events_properties_object_check
  check (jsonb_typeof(properties) = 'object');

create index idx_workspaces_owner_user on public.workspaces(owner_user_id);
create index idx_audit_actor_user on public.audit_logs(actor_user_id)
where actor_user_id is not null;
create index idx_redirect_links_workspace on public.redirect_links(workspace_id);
create index idx_redirect_links_site on public.redirect_links(site_id);

create or replace function public.consume_rate_limit(
  bucket_key text,
  window_started_at timestamptz,
  max_count integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_count integer;
begin
  if max_count < 1 then
    raise exception 'max_count must be positive';
  end if;

  insert into private.rate_limit_buckets(bucket_key, window_start, count)
  values (bucket_key, window_started_at, 1)
  on conflict on constraint rate_limit_buckets_pkey
  do update set
    window_start = case
      when private.rate_limit_buckets.window_start = window_started_at
        then private.rate_limit_buckets.window_start
      else window_started_at
    end,
    count = case
      when private.rate_limit_buckets.window_start = window_started_at
        then private.rate_limit_buckets.count + 1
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
set search_path = ''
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
    count(*) filter (where event_name in ('redirect_click', 'outbound_click')),
    0
  from public.analytics_events
  where occurred_at >= (target_date::timestamp at time zone 'UTC')
    and occurred_at < ((target_date + 1)::timestamp at time zone 'UTC')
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
set search_path = ''
as $$
declare
  deleted_count integer;
begin
  if retain_days < 1 then
    raise exception 'retain_days must be positive';
  end if;

  with expired as (
    select id
    from public.analytics_events
    where received_at < now() - make_interval(days => retain_days)
    order by received_at
    limit 10000
  )
  delete from public.analytics_events events
  using expired
  where events.id = expired.id;

  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.consume_rate_limit(text, timestamptz, integer) from public, anon, authenticated;
revoke all on function public.rollup_analytics_daily(date) from public, anon, authenticated;
revoke all on function public.delete_expired_analytics_events(integer) from public, anon, authenticated;

grant execute on function public.consume_rate_limit(text, timestamptz, integer) to service_role;
grant execute on function public.rollup_analytics_daily(date) to service_role;
grant execute on function public.delete_expired_analytics_events(integer) to service_role;

grant select, insert, update, delete on public.workspaces to service_role;
grant select, insert, update, delete on public.workspace_members to service_role;
grant select, insert, update, delete on public.sites to service_role;
grant select, insert, update, delete on public.audit_logs to service_role;
grant select, insert, update, delete on public.redirect_links to service_role;
grant select, insert, update, delete on public.analytics_events to service_role;
grant select, insert, update, delete on public.analytics_daily_rollups to service_role;
