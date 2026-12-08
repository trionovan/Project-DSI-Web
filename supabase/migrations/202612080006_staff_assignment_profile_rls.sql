create or replace function public.get_my_profile()
returns table (
  id uuid,
  full_name text,
  email text,
  role public.app_role,
  company_id uuid,
  is_active boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.email, p.role, p.company_id, p.is_active
  from public.profiles p
  where p.id = auth.uid()
$$;

create or replace function public.can_view_conversation_profile(target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_role() is not null
    and (
      target_profile_id = auth.uid()
      or exists (
        select 1
        from public.conversation_participants shared
        join public.conversations c on c.id = shared.conversation_id
        where shared.profile_id = target_profile_id
          and (
            public.is_admin()
            or exists (
              select 1
              from public.conversation_participants own
              where own.conversation_id = c.id
                and own.profile_id = auth.uid()
            )
          )
      )
    )
$$;

create or replace function public.list_assignable_staff()
returns table (id uuid, full_name text, role public.app_role)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only administrators can list assignable staff';
  end if;

  return query
  select p.id, p.full_name, p.role
  from public.profiles p
  where p.is_active
    and p.role in (
      'technical_support'::public.app_role,
      'admin'::public.app_role,
      'super_admin'::public.app_role
    )
  order by p.full_name;
end;
$$;

create or replace function public.list_support_assignees()
returns table (id uuid, full_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name
  from public.profiles p
  where public.is_admin()
    and p.is_active
    and p.role in (
      'technical_support'::public.app_role,
      'admin'::public.app_role,
      'super_admin'::public.app_role
    )
  order by p.full_name
$$;

create or replace function public.assign_consultation_request(
  target_request_id uuid,
  target_staff_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only administrators can assign consultations';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = target_staff_id
      and p.is_active
      and p.role in (
        'technical_support'::public.app_role,
        'admin'::public.app_role,
        'super_admin'::public.app_role
      )
  ) then
    raise exception 'The selected staff account is inactive or invalid';
  end if;
  update public.consultation_requests
  set assigned_to = target_staff_id
  where id = target_request_id;
  if not found then
    raise exception 'Consultation request not found';
  end if;
end;
$$;

create or replace function public.manage_support_ticket(
  target_ticket_id uuid,
  target_status text default null,
  target_priority text default null,
  target_resolution text default null,
  target_assignee_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role public.app_role := public.current_user_role();
  current_status text;
  next_status text;
begin
  if auth.uid() is null
    or actor_role is null
    or actor_role not in ('technical_support'::public.app_role, 'admin'::public.app_role, 'super_admin'::public.app_role)
    or not public.can_access_support_ticket(target_ticket_id)
  then
    raise exception 'Only assigned technical support and administrators can manage this ticket';
  end if;
  if target_status is not null
    and target_status not in ('open', 'in_progress', 'waiting_customer', 'resolved', 'closed')
  then
    raise exception 'Invalid support ticket status';
  end if;
  if target_priority is not null
    and target_priority not in ('low', 'normal', 'high', 'urgent')
  then
    raise exception 'Invalid support ticket priority';
  end if;

  select t.status into current_status
  from public.support_tickets t
  where t.id = target_ticket_id
  for update;
  if not found then
    raise exception 'Support ticket not found';
  end if;
  next_status := coalesce(target_status, current_status);

  if target_resolution is not null
    and length(trim(target_resolution)) > 0
    and next_status not in ('resolved', 'closed')
  then
    raise exception 'A resolution can only be saved when the ticket is resolved or closed';
  end if;
  if target_assignee_id is not null
    and public.is_admin()
    and not exists (
      select 1 from public.profiles p
      where p.id = target_assignee_id
        and p.is_active
        and p.role in (
          'technical_support'::public.app_role,
          'admin'::public.app_role,
          'super_admin'::public.app_role
        )
    )
  then
    raise exception 'Assignee must be an active technical support user or administrator';
  end if;
  if target_assignee_id is not null and not public.is_admin() then
    raise exception 'Only administrators can assign support tickets';
  end if;

  update public.support_tickets t
  set status = next_status,
      priority = coalesce(target_priority, t.priority),
      resolution = case
        when next_status in ('resolved', 'closed') then coalesce(target_resolution, t.resolution)
        else ''
      end,
      assigned_to = case when public.is_admin() and target_assignee_id is not null
        then target_assignee_id else t.assigned_to end,
      resolved_at = case
        when next_status = 'resolved' then coalesce(t.resolved_at, now())
        when next_status in ('open', 'in_progress', 'waiting_customer') then null
        else t.resolved_at
      end
  where t.id = target_ticket_id;
end;
$$;

drop policy if exists "Users can read permitted profiles" on public.profiles;
drop policy if exists "Administrators can manage profiles" on public.profiles;
drop policy if exists "Users can read own profiles" on public.profiles;
create policy "Users can read own profiles"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

drop policy if exists "Administrators can insert profiles" on public.profiles;
create policy "Administrators can insert profiles"
on public.profiles for insert
to authenticated
with check ((select public.is_admin()));

drop policy if exists "Administrators can update profiles" on public.profiles;
create policy "Administrators can update profiles"
on public.profiles for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Administrators can delete profiles" on public.profiles;
create policy "Administrators can delete profiles"
on public.profiles for delete
to authenticated
using ((select public.is_admin()));

drop policy if exists "Staff can read active staff profiles" on public.profiles;
create policy "Staff can read active staff profiles"
on public.profiles for select
to authenticated
using (
  public.is_staff()
  and is_active
  and role <> 'customer'::public.app_role
);

revoke select on table public.profiles from PUBLIC, anon, authenticated;
revoke select (id, full_name, email, role, company_id, is_active, created_at, updated_at)
  on table public.profiles from PUBLIC, anon, authenticated;
grant select (id, full_name, role) on table public.profiles to authenticated;
grant select on table public.profiles to service_role;

revoke all on function public.get_my_profile() from public;
revoke all on function public.can_view_conversation_profile(uuid) from public;
revoke all on function public.list_assignable_staff() from public;
revoke all on function public.assign_consultation_request(uuid, uuid) from public;
revoke all on function public.manage_support_ticket(uuid, text, text, text, uuid) from public;
grant execute on function public.get_my_profile() to authenticated;
grant execute on function public.can_view_conversation_profile(uuid) to authenticated;
grant execute on function public.list_assignable_staff() to authenticated;
grant execute on function public.assign_consultation_request(uuid, uuid) to authenticated;
grant execute on function public.manage_support_ticket(uuid, text, text, text, uuid) to authenticated;
