create type public.app_role as enum (
  'customer',
  'sales',
  'consultant',
  'project_manager',
  'finance',
  'technical_support',
  'hr',
  'executive',
  'admin',
  'super_admin'
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = lower(code) and code ~ '^[a-z0-9-]+$'),
  name text not null check (length(trim(name)) > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  email text not null unique,
  role public.app_role not null default 'customer',
  company_id uuid references public.companies(id) on delete restrict,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  table_name text not null check (table_name in ('companies', 'profiles')),
  record_id uuid not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index profiles_company_id_idx on public.profiles(company_id);
create index profiles_role_active_idx on public.profiles(role, is_active);
create index audit_logs_actor_created_idx on public.audit_logs(actor_id, created_at desc);
create index audit_logs_record_idx on public.audit_logs(table_name, record_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger companies_set_updated_at
before update on public.companies
for each row execute function public.set_updated_at();

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create or replace function public.current_user_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true
$$;

create or replace function public.current_user_company_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.company_id
  from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() <> 'customer'::public.app_role, false)
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() in ('admin'::public.app_role, 'super_admin'::public.app_role), false)
$$;

create or replace function public.protect_profile_access()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null
    and (new.role is distinct from old.role
      or new.company_id is distinct from old.company_id
      or new.is_active is distinct from old.is_active
      or new.email is distinct from old.email)
    and not public.is_admin()
  then
    raise exception 'Only administrators can change a profile role, company, active status, or email';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_access
before update on public.profiles
for each row execute function public.protect_profile_access();

create or replace function public.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_name text;
begin
  profile_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(new.email, '@', 1), ''),
    'User'
  );
  insert into public.profiles (id, full_name, email)
  values (new.id, profile_name, lower(new.email))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.create_profile_for_auth_user();

create or replace function public.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb;
  new_row jsonb;
  target_id uuid;
begin
  if tg_op <> 'INSERT' then
    old_row := to_jsonb(old);
    target_id := old.id;
  end if;
  if tg_op <> 'DELETE' then
    new_row := to_jsonb(new);
    target_id := new.id;
  end if;

  insert into public.audit_logs (actor_id, action, table_name, record_id, old_data, new_data)
  values (auth.uid(), tg_op, tg_table_name, target_id, old_row, new_row);

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger companies_audit_log
after insert or update or delete on public.companies
for each row execute function public.write_audit_log();

create trigger profiles_audit_log
after insert or update or delete on public.profiles
for each row execute function public.write_audit_log();

alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.audit_logs enable row level security;

create policy "Customers and staff can read permitted companies"
on public.companies for select
to authenticated
using (id = (select public.current_user_company_id()) or (select public.is_staff()));

create policy "Administrators can insert companies"
on public.companies for insert
to authenticated
with check ((select public.is_admin()));

create policy "Administrators can update companies"
on public.companies for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Administrators can delete companies"
on public.companies for delete
to authenticated
using ((select public.is_admin()));

create policy "Users can read permitted profiles"
on public.profiles for select
to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));

create policy "Users can update their own basic profile"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "Administrators can manage profiles"
on public.profiles for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Administrators can read audit logs"
on public.audit_logs for select
to authenticated
using ((select public.is_admin()));
