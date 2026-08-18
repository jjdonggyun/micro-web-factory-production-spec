create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public;

create type public.workspace_role as enum ('OWNER', 'ADMIN', 'EDITOR', 'VIEWER');
create type public.site_status as enum ('DRAFT', 'ACTIVE', 'PAUSED', 'ARCHIVED');

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.workspace_role not null,
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  slug text not null check (slug ~ '^[a-z0-9-]{2,80}$'),
  domain text,
  category text,
  locale text not null default 'ko-KR',
  timezone text not null default 'Asia/Seoul',
  status public.site_status not null default 'DRAFT',
  site_public_key text not null unique check (char_length(site_public_key) >= 16),
  allowed_origins text[] not null default '{}',
  repository_path text,
  vercel_project_id text,
  analytics_enabled boolean not null default true,
  marketing_enabled boolean not null default false,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, slug)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_type text not null check (actor_type in ('USER', 'SYSTEM', 'SERVICE')),
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (char_length(action) between 1 and 120),
  entity_type text not null check (char_length(entity_type) between 1 and 80),
  entity_id uuid,
  request_id text,
  ip_hash text,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index idx_sites_workspace on public.sites(workspace_id, status);
create index idx_audit_workspace_time on public.audit_logs(workspace_id, created_at desc);
create index idx_workspace_members_user on public.workspace_members(user_id, workspace_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_workspaces_updated_at
before update on public.workspaces
for each row execute function public.set_updated_at();

create trigger set_sites_updated_at
before update on public.sites
for each row execute function public.set_updated_at();

create or replace function private.has_workspace_role(
  target_workspace_id uuid,
  allowed_roles public.workspace_role[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role = any(allowed_roles)
  );
$$;

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.sites enable row level security;
alter table public.audit_logs enable row level security;

create policy "workspace members can read workspaces"
on public.workspaces
for select
to authenticated
using (private.has_workspace_role(id, array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]));

create policy "owners can update workspaces"
on public.workspaces
for update
to authenticated
using (private.has_workspace_role(id, array['OWNER']::public.workspace_role[]))
with check (private.has_workspace_role(id, array['OWNER']::public.workspace_role[]));

create policy "workspace members can read members"
on public.workspace_members
for select
to authenticated
using (private.has_workspace_role(workspace_id, array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]));

create policy "owners can manage members"
on public.workspace_members
for all
to authenticated
using (private.has_workspace_role(workspace_id, array['OWNER']::public.workspace_role[]))
with check (private.has_workspace_role(workspace_id, array['OWNER']::public.workspace_role[]));

create policy "workspace members can read sites"
on public.sites
for select
to authenticated
using (private.has_workspace_role(workspace_id, array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]));

create policy "admins can create sites"
on public.sites
for insert
to authenticated
with check (private.has_workspace_role(workspace_id, array['OWNER','ADMIN']::public.workspace_role[]));

create policy "editors can update sites"
on public.sites
for update
to authenticated
using (private.has_workspace_role(workspace_id, array['OWNER','ADMIN','EDITOR']::public.workspace_role[]))
with check (private.has_workspace_role(workspace_id, array['OWNER','ADMIN','EDITOR']::public.workspace_role[]));

create policy "owners can delete archived sites"
on public.sites
for delete
to authenticated
using (
  status = 'ARCHIVED'
  and private.has_workspace_role(workspace_id, array['OWNER']::public.workspace_role[])
);

create policy "admins can read audit logs"
on public.audit_logs
for select
to authenticated
using (private.has_workspace_role(workspace_id, array['OWNER','ADMIN']::public.workspace_role[]));

create policy "workspace members can append audit logs"
on public.audit_logs
for insert
to authenticated
with check (private.has_workspace_role(workspace_id, array['OWNER','ADMIN','EDITOR','VIEWER']::public.workspace_role[]));

grant usage on schema private to authenticated;
revoke all on function private.has_workspace_role(uuid, public.workspace_role[]) from public;
grant execute on function private.has_workspace_role(uuid, public.workspace_role[]) to authenticated;

grant select, insert, update, delete on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;
grant select, insert, update, delete on public.sites to authenticated;
grant select, insert on public.audit_logs to authenticated;
