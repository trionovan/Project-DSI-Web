create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  name text not null check (length(trim(name)) between 1 and 200),
  description text not null default '',
  status text not null default 'active' check (status in ('active', 'on_hold', 'completed', 'cancelled')),
  current_phase text not null default 'Discovery',
  progress_percent integer not null default 0 check (progress_percent between 0 and 100),
  start_date date,
  target_date date,
  project_manager_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_phases (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  sort_order integer not null check (sort_order > 0),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'blocked')),
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, sort_order)
);

create table if not exists public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  assignee_id uuid references public.profiles(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'blocked')),
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role_in_project text not null default 'member' check (length(trim(role_in_project)) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (project_id, profile_id)
);

create table if not exists public.approvals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  description text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_at timestamptz not null default now(),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  package_name text not null check (length(trim(package_name)) between 1 and 200),
  status text not null default 'active' check (status in ('active', 'inactive', 'expired')),
  active_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  number text not null,
  title text not null check (length(trim(title)) between 1 and 200),
  start_date date,
  end_date date,
  file_path text,
  status text not null default 'active' check (status in ('draft', 'active', 'expired', 'terminated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, number)
);

create table if not exists public.quotations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  number text not null,
  title text not null check (length(trim(title)) between 1 and 200),
  total numeric(16, 2) not null check (total >= 0),
  status text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'rejected', 'expired')),
  valid_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, number)
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  number text not null,
  issue_date date not null default current_date,
  due_date date not null,
  total numeric(16, 2) not null default 0 check (total >= 0),
  status text not null default 'unpaid'
    check (status in ('unpaid', 'pending_verification', 'paid', 'overdue', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, number)
);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null check (length(trim(description)) between 1 and 240),
  qty numeric(12, 2) not null check (qty > 0),
  unit_price numeric(16, 2) not null check (unit_price >= 0),
  subtotal numeric(16, 2) not null check (subtotal >= 0),
  created_at timestamptz not null default now()
);

create index if not exists projects_company_target_idx
  on public.projects(company_id, target_date);
create index if not exists projects_manager_idx
  on public.projects(project_manager_id, target_date);
create index if not exists project_phases_project_order_idx
  on public.project_phases(project_id, sort_order);
create index if not exists project_tasks_project_status_idx
  on public.project_tasks(project_id, status, due_date);
create index if not exists project_members_profile_idx
  on public.project_members(profile_id, project_id);
create index if not exists approvals_project_status_idx
  on public.approvals(project_id, status, requested_at desc);
create index if not exists services_company_status_idx
  on public.services(company_id, status);
create index if not exists contracts_company_end_date_idx
  on public.contracts(company_id, end_date);
create index if not exists quotations_company_created_idx
  on public.quotations(company_id, created_at desc);
create index if not exists invoices_company_due_date_idx
  on public.invoices(company_id, due_date);
create index if not exists invoice_items_invoice_idx
  on public.invoice_items(invoice_id);

create or replace function public.business_can_access_project(target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_role() is not null
    and exists (
      select 1
      from public.projects p
      where p.id = target_project_id
        and (
          public.is_admin()
          or public.is_staff()
          or p.company_id = public.current_user_company_id()
        )
    )
$$;

create or replace function public.business_can_manage_project(target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    or (
      public.current_user_role() = 'project_manager'::public.app_role
      and exists (
        select 1 from public.projects p
        where p.id = target_project_id
          and p.project_manager_id = auth.uid()
      )
    )
$$;

create or replace function public.business_can_access_invoice(target_invoice_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_role() is not null
    and exists (
      select 1 from public.invoices i
      where i.id = target_invoice_id
        and (
          public.is_staff()
          or i.company_id = public.current_user_company_id()
        )
    )
$$;

create or replace function public.set_business_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.recalculate_project_phase_progress()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_project_id uuid;
  phase_total integer;
  completed_total integer;
  in_progress_total integer;
  next_phase text;
begin
  if tg_op = 'DELETE' then
    target_project_id := old.project_id;
  else
    target_project_id := new.project_id;
  end if;
  select count(*),
    count(*) filter (where pp.status = 'completed'),
    count(*) filter (where pp.status = 'in_progress')
  into phase_total, completed_total, in_progress_total
  from public.project_phases pp
  where pp.project_id = target_project_id;

  select pp.name into next_phase
  from public.project_phases pp
  where pp.project_id = target_project_id
    and pp.status <> 'completed'
  order by pp.sort_order
  limit 1;

  if next_phase is null then
    select pp.name into next_phase
    from public.project_phases pp
    where pp.project_id = target_project_id
    order by pp.sort_order desc
    limit 1;
  end if;

  update public.projects
  set progress_percent = case when phase_total = 0 then 0
      else least(100, round(completed_total * 100.0 / phase_total)::integer
        + round(in_progress_total * 40.0 / phase_total)::integer)
    end,
    current_phase = coalesce(next_phase, current_phase)
  where id = target_project_id;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace function public.protect_project_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null
    and not public.is_admin()
    and (
      new.company_id is distinct from old.company_id
      or new.project_manager_id is distinct from old.project_manager_id
    )
  then
    raise exception 'Only administrators can change a project company or project manager';
  end if;
  return new;
end;
$$;

create or replace function public.validate_project_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = new.profile_id
      and p.is_active
      and p.role <> 'customer'::public.app_role
  ) then
    raise exception 'Project members must be active DSI staff';
  end if;
  return new;
end;
$$;

create or replace function public.list_business_assignees()
returns table (id uuid, full_name text, role public.app_role)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (
    public.is_admin()
    or public.current_user_role() = 'project_manager'::public.app_role
  ) then
    raise exception 'Only administrators and project managers can list assignable staff';
  end if;

  return query
  select p.id, p.full_name, p.role
  from public.profiles p
  where p.is_active
    and p.role <> 'customer'::public.app_role
  order by p.full_name;
end;
$$;

create or replace function public.create_business_project(
  target_company_id uuid,
  target_name text,
  target_description text,
  target_start_date date,
  target_date date,
  target_project_manager_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  assigned_manager_id uuid := target_project_manager_id;
  new_project_id uuid;
begin
  if actor_id is null
    or not (
      public.is_admin()
      or public.current_user_role() = 'project_manager'::public.app_role
    )
  then
    raise exception 'Only administrators and project managers can create projects';
  end if;
  if length(trim(coalesce(target_name, ''))) not between 1 and 200 then
    raise exception 'Project name must contain between 1 and 200 characters';
  end if;
  if not exists (select 1 from public.companies c where c.id = target_company_id and c.is_active) then
    raise exception 'Select an active company';
  end if;
  if public.current_user_role() = 'project_manager'::public.app_role then
    assigned_manager_id := actor_id;
  elsif assigned_manager_id is not null and not exists (
    select 1 from public.profiles p
    where p.id = assigned_manager_id
      and p.is_active
      and p.role <> 'customer'::public.app_role
  ) then
    raise exception 'Project manager must be an active DSI staff member';
  end if;

  insert into public.projects (
    company_id, name, description, status, current_phase, start_date, target_date, project_manager_id
  )
  values (
    target_company_id, trim(target_name), coalesce(target_description, ''), 'active',
    'Discovery', target_start_date, target_date, assigned_manager_id
  )
  returning id into new_project_id;

  insert into public.project_phases (project_id, name, sort_order, status)
  values
    (new_project_id, 'Discovery', 1, 'pending'),
    (new_project_id, 'Design', 2, 'pending'),
    (new_project_id, 'Development', 3, 'pending'),
    (new_project_id, 'UAT', 4, 'pending'),
    (new_project_id, 'Go Live', 5, 'pending');

  return new_project_id;
end;
$$;

create or replace function public.decide_business_approval(
  target_approval_id uuid,
  target_decision text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
    or public.current_user_role() <> 'customer'::public.app_role
    or target_decision not in ('approved', 'rejected')
  then
    raise exception 'Only customers can approve or reject an approval';
  end if;

  update public.approvals a
  set status = target_decision,
      decided_by = auth.uid(),
      decided_at = now()
  from public.projects p
  where a.id = target_approval_id
    and a.project_id = p.id
    and p.company_id = public.current_user_company_id()
    and a.status = 'pending';

  if not found then
    raise exception 'Approval not found, already decided, or not available to this company';
  end if;
end;
$$;

create or replace function public.create_business_invoice(
  target_company_id uuid,
  target_number text,
  target_issue_date date,
  target_due_date date,
  target_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_invoice_id uuid;
  line_item record;
  line_subtotal numeric(16, 2);
  invoice_total numeric(16, 2) := 0;
  item_count integer := 0;
begin
  if auth.uid() is null
    or not (
      public.is_admin()
      or public.current_user_role() = 'finance'::public.app_role
    )
  then
    raise exception 'Only finance staff and administrators can create invoices';
  end if;
  if length(trim(coalesce(target_number, ''))) not between 1 and 80 then
    raise exception 'Invoice number must contain between 1 and 80 characters';
  end if;
  if target_due_date is null or target_issue_date is null then
    raise exception 'Invoice issue date and due date are required';
  end if;
  if jsonb_typeof(target_items) is distinct from 'array' then
    raise exception 'Invoice items must be provided as a JSON array';
  end if;
  if jsonb_array_length(target_items) = 0 then
    raise exception 'At least one invoice item is required';
  end if;
  if not exists (select 1 from public.companies c where c.id = target_company_id and c.is_active) then
    raise exception 'Select an active company';
  end if;

  insert into public.invoices (company_id, number, issue_date, due_date, total, status)
  values (target_company_id, trim(target_number), target_issue_date, target_due_date, 0, 'unpaid')
  returning id into new_invoice_id;

  for line_item in
    select item.description, item.qty, item.unit_price
    from jsonb_to_recordset(target_items) as item(description text, qty numeric, unit_price numeric)
  loop
    if length(trim(coalesce(line_item.description, ''))) not between 1 and 240
      or line_item.qty is null or line_item.qty <= 0
      or line_item.unit_price is null or line_item.unit_price < 0
    then
      raise exception 'Invoice item description, quantity, or unit price is invalid';
    end if;
    line_subtotal := round(line_item.qty * line_item.unit_price, 2);
    insert into public.invoice_items (invoice_id, description, qty, unit_price, subtotal)
    values (new_invoice_id, trim(line_item.description), line_item.qty, line_item.unit_price, line_subtotal);
    invoice_total := invoice_total + line_subtotal;
    item_count := item_count + 1;
  end loop;

  if item_count = 0 then
    raise exception 'At least one valid invoice item is required';
  end if;
  update public.invoices set total = invoice_total where id = new_invoice_id;
  return new_invoice_id;
end;
$$;

alter table public.projects enable row level security;
alter table public.project_phases enable row level security;
alter table public.project_tasks enable row level security;
alter table public.project_members enable row level security;
alter table public.approvals enable row level security;
alter table public.services enable row level security;
alter table public.contracts enable row level security;
alter table public.quotations enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;

drop policy if exists "Business users can read permitted projects" on public.projects;
create policy "Business users can read permitted projects"
on public.projects for select to authenticated
using (
  public.current_user_role() is not null
  and (
    public.is_admin()
    or public.is_staff()
    or company_id = public.current_user_company_id()
  )
);
drop policy if exists "Administrators and project managers can create projects" on public.projects;
create policy "Administrators and project managers can create projects"
on public.projects for insert to authenticated
with check (
  public.is_admin()
  or (
    public.current_user_role() = 'project_manager'::public.app_role
    and project_manager_id = auth.uid()
  )
);
drop policy if exists "Project leads and administrators can update projects" on public.projects;
create policy "Project leads and administrators can update projects"
on public.projects for update to authenticated
using (public.business_can_manage_project(id))
with check (
  public.is_admin()
  or (
    public.current_user_role() = 'project_manager'::public.app_role
    and project_manager_id = auth.uid()
  )
);
drop policy if exists "Project leads and administrators can delete projects" on public.projects;
create policy "Project leads and administrators can delete projects"
on public.projects for delete to authenticated
using (public.business_can_manage_project(id));

drop policy if exists "Users can read permitted project phases" on public.project_phases;
create policy "Users can read permitted project phases"
on public.project_phases for select to authenticated
using (public.business_can_access_project(project_id));
drop policy if exists "Project leads can manage project phases" on public.project_phases;
create policy "Project leads can manage project phases"
on public.project_phases for all to authenticated
using (public.business_can_manage_project(project_id))
with check (public.business_can_manage_project(project_id));

drop policy if exists "Staff can read project tasks" on public.project_tasks;
create policy "Staff can read project tasks"
on public.project_tasks for select to authenticated
using (public.is_staff() and public.business_can_access_project(project_id));
drop policy if exists "Project leads can manage project tasks" on public.project_tasks;
create policy "Project leads can manage project tasks"
on public.project_tasks for all to authenticated
using (public.business_can_manage_project(project_id))
with check (public.business_can_manage_project(project_id));

drop policy if exists "Users can read permitted project members" on public.project_members;
create policy "Users can read permitted project members"
on public.project_members for select to authenticated
using (public.is_staff() and public.business_can_access_project(project_id));
drop policy if exists "Project leads can manage project members" on public.project_members;
create policy "Project leads can manage project members"
on public.project_members for all to authenticated
using (public.business_can_manage_project(project_id))
with check (public.business_can_manage_project(project_id));

drop policy if exists "Users can read permitted approvals" on public.approvals;
create policy "Users can read permitted approvals"
on public.approvals for select to authenticated
using (
  public.current_user_role() is not null
  and (
    public.is_staff()
    or exists (
      select 1 from public.projects p
      where p.id = approvals.project_id
        and p.company_id = public.current_user_company_id()
    )
  )
);
drop policy if exists "Administrators can manage approvals" on public.approvals;
create policy "Administrators can manage approvals"
on public.approvals for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Users can read permitted services" on public.services;
create policy "Users can read permitted services"
on public.services for select to authenticated
using (
  public.current_user_role() is not null
  and (public.is_staff() or company_id = public.current_user_company_id())
);
drop policy if exists "Administrators can manage services" on public.services;
create policy "Administrators can manage services"
on public.services for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Users can read permitted contracts" on public.contracts;
create policy "Users can read permitted contracts"
on public.contracts for select to authenticated
using (
  public.current_user_role() is not null
  and (public.is_staff() or company_id = public.current_user_company_id())
);
drop policy if exists "Administrators can manage contracts" on public.contracts;
create policy "Administrators can manage contracts"
on public.contracts for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Users can read permitted quotations" on public.quotations;
create policy "Users can read permitted quotations"
on public.quotations for select to authenticated
using (
  public.current_user_role() is not null
  and (public.is_staff() or company_id = public.current_user_company_id())
);
drop policy if exists "Administrators can manage quotations" on public.quotations;
create policy "Administrators can manage quotations"
on public.quotations for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Users can read permitted invoices" on public.invoices;
create policy "Users can read permitted invoices"
on public.invoices for select to authenticated
using (
  public.current_user_role() is not null
  and (public.is_staff() or company_id = public.current_user_company_id())
);
drop policy if exists "Finance and administrators can manage invoices" on public.invoices;
create policy "Finance and administrators can manage invoices"
on public.invoices for all to authenticated
using (public.is_admin() or public.current_user_role() = 'finance'::public.app_role)
with check (public.is_admin() or public.current_user_role() = 'finance'::public.app_role);

drop policy if exists "Users can read permitted invoice items" on public.invoice_items;
create policy "Users can read permitted invoice items"
on public.invoice_items for select to authenticated
using (public.business_can_access_invoice(invoice_id));
drop policy if exists "Finance and administrators can manage invoice items" on public.invoice_items;
create policy "Finance and administrators can manage invoice items"
on public.invoice_items for all to authenticated
using (
  (public.is_admin() or public.current_user_role() = 'finance'::public.app_role)
  and public.business_can_access_invoice(invoice_id)
)
with check (
  (public.is_admin() or public.current_user_role() = 'finance'::public.app_role)
  and public.business_can_access_invoice(invoice_id)
);

drop trigger if exists projects_set_business_updated_at on public.projects;
create trigger projects_set_business_updated_at
before update on public.projects
for each row execute function public.set_business_updated_at();
drop trigger if exists project_phases_set_business_updated_at on public.project_phases;
create trigger project_phases_set_business_updated_at
before update on public.project_phases
for each row execute function public.set_business_updated_at();
drop trigger if exists project_tasks_set_business_updated_at on public.project_tasks;
create trigger project_tasks_set_business_updated_at
before update on public.project_tasks
for each row execute function public.set_business_updated_at();
drop trigger if exists approvals_set_business_updated_at on public.approvals;
create trigger approvals_set_business_updated_at
before update on public.approvals
for each row execute function public.set_business_updated_at();
drop trigger if exists services_set_business_updated_at on public.services;
create trigger services_set_business_updated_at
before update on public.services
for each row execute function public.set_business_updated_at();
drop trigger if exists contracts_set_business_updated_at on public.contracts;
create trigger contracts_set_business_updated_at
before update on public.contracts
for each row execute function public.set_business_updated_at();
drop trigger if exists quotations_set_business_updated_at on public.quotations;
create trigger quotations_set_business_updated_at
before update on public.quotations
for each row execute function public.set_business_updated_at();
drop trigger if exists invoices_set_business_updated_at on public.invoices;
create trigger invoices_set_business_updated_at
before update on public.invoices
for each row execute function public.set_business_updated_at();
drop trigger if exists projects_protect_assignment on public.projects;
create trigger projects_protect_assignment
before update on public.projects
for each row execute function public.protect_project_assignment();
drop trigger if exists project_members_validate_member on public.project_members;
create trigger project_members_validate_member
before insert or update on public.project_members
for each row execute function public.validate_project_member();
drop trigger if exists project_phases_recalculate_progress on public.project_phases;
create trigger project_phases_recalculate_progress
after insert or update or delete on public.project_phases
for each row execute function public.recalculate_project_phase_progress();

revoke all on function public.business_can_access_project(uuid) from public;
revoke all on function public.business_can_manage_project(uuid) from public;
revoke all on function public.business_can_access_invoice(uuid) from public;
revoke all on function public.list_business_assignees() from public;
revoke all on function public.create_business_project(uuid, text, text, date, date, uuid) from public;
revoke all on function public.decide_business_approval(uuid, text) from public;
revoke all on function public.create_business_invoice(uuid, text, date, date, jsonb) from public;
grant execute on function public.business_can_access_project(uuid) to authenticated;
grant execute on function public.business_can_manage_project(uuid) to authenticated;
grant execute on function public.business_can_access_invoice(uuid) to authenticated;
grant execute on function public.list_business_assignees() to authenticated;
grant execute on function public.create_business_project(uuid, text, text, date, date, uuid) to authenticated;
grant execute on function public.decide_business_approval(uuid, text) to authenticated;
grant execute on function public.create_business_invoice(uuid, text, date, date, jsonb) to authenticated;

grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.project_phases to authenticated;
grant select, insert, update, delete on public.project_tasks to authenticated;
grant select, insert, update, delete on public.project_members to authenticated;
grant select, insert, update, delete on public.approvals to authenticated;
grant select, insert, update, delete on public.services to authenticated;
grant select, insert, update, delete on public.contracts to authenticated;
grant select, insert, update, delete on public.quotations to authenticated;
grant select, insert, update, delete on public.invoices to authenticated;
grant select, insert, update, delete on public.invoice_items to authenticated;
