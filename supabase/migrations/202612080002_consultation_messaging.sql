create type public.consultation_status as enum (
  'new',
  'in_progress',
  'waiting_customer',
  'resolved',
  'closed'
);

create table public.consultation_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  created_by uuid not null references public.profiles(id) on delete restrict,
  subject text not null check (length(trim(subject)) between 1 and 200),
  description text not null check (length(trim(description)) between 1 and 10000),
  category text not null check (length(trim(category)) between 1 and 80),
  preferred_schedule timestamptz,
  status public.consultation_status not null default 'new',
  assigned_to uuid not null references public.profiles(id) on delete restrict,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  consultation_request_id uuid unique references public.consultation_requests(id) on delete set null,
  company_id uuid not null references public.companies(id) on delete restrict,
  subject text not null check (length(trim(subject)) between 1 and 200),
  last_message_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'closed')),
  assigned_to uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (conversation_id, profile_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (length(trim(body)) between 1 and 10000),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);

create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (length(trim(file_name)) between 1 and 255),
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
  size bigint not null check (size between 1 and 10485760),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('consultation_request', 'message')),
  title text not null,
  body text not null,
  link text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index consultation_requests_company_created_idx
  on public.consultation_requests(company_id, created_at desc);
create index consultation_requests_assigned_status_idx
  on public.consultation_requests(assigned_to, status, created_at desc);
create index conversations_company_activity_idx
  on public.conversations(company_id, last_message_at desc);
create index conversations_assigned_activity_idx
  on public.conversations(assigned_to, last_message_at desc);
create index conversation_participants_profile_idx
  on public.conversation_participants(profile_id, conversation_id);
create index messages_conversation_created_idx
  on public.messages(conversation_id, created_at);
create index message_attachments_message_idx
  on public.message_attachments(message_id);
create index notifications_profile_unread_idx
  on public.notifications(profile_id, is_read, created_at desc);

create or replace function public.can_access_conversation(
  target_company_id uuid,
  target_conversation_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversations c
    where c.id = target_conversation_id
      and c.company_id = target_company_id
      and public.current_user_role() is not null
      and (
        public.is_admin()
        or (
          public.current_user_role() = 'customer'::public.app_role
          and c.company_id = public.current_user_company_id()
        )
        or c.assigned_to = auth.uid()
        or exists (
          select 1
          from public.conversation_participants cp
          where cp.conversation_id = c.id
            and cp.profile_id = auth.uid()
        )
      )
  )
$$;

create or replace function public.can_access_conversation_path(
  target_company_id text,
  target_conversation_id text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversations c
    where c.company_id::text = target_company_id
      and c.id::text = target_conversation_id
      and public.current_user_role() is not null
      and (
        public.is_admin()
        or (
          public.current_user_role() = 'customer'::public.app_role
          and c.company_id = public.current_user_company_id()
        )
        or c.assigned_to = auth.uid()
        or exists (
          select 1
          from public.conversation_participants cp
          where cp.conversation_id = c.id
            and cp.profile_id = auth.uid()
        )
      )
  )
$$;

create or replace function public.can_send_conversation_message_path(
  target_company_id text,
  target_conversation_id text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversations c
    join public.conversation_participants cp on cp.conversation_id = c.id
    where c.company_id::text = target_company_id
      and c.id::text = target_conversation_id
      and public.current_user_role() is not null
      and cp.profile_id = auth.uid()
  )
$$;

create or replace function public.can_view_conversation_profile(target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_role() is not null
    and (target_profile_id = auth.uid()
      or public.is_admin()
      or exists (
      select 1
      from public.conversation_participants own
      join public.conversation_participants shared
        on shared.conversation_id = own.conversation_id
      where own.profile_id = auth.uid()
        and shared.profile_id = target_profile_id
      ))
$$;

create or replace function public.can_send_conversation_message(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversation_participants cp
    where cp.conversation_id = target_conversation_id
      and cp.profile_id = auth.uid()
      and public.current_user_role() is not null
  )
$$;

create or replace function public.set_messaging_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger consultation_requests_set_updated_at
before update on public.consultation_requests
for each row execute function public.set_messaging_updated_at();

create trigger conversations_set_updated_at
before update on public.conversations
for each row execute function public.set_messaging_updated_at();

create or replace function public.validate_conversation_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = new.assigned_to
      and p.is_active
      and p.role <> 'customer'::public.app_role
  ) then
    raise exception 'Conversation must be assigned to an active DSI staff member';
  end if;
  return new;
end;
$$;

create trigger conversations_validate_assignment
before insert or update of assigned_to on public.conversations
for each row execute function public.validate_conversation_assignment();

create or replace function public.protect_consultation_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assigned_to is distinct from old.assigned_to
    and not exists (
      select 1 from public.profiles p
      where p.id = new.assigned_to
        and p.is_active
        and p.role <> 'customer'::public.app_role
    )
  then
    raise exception 'Consultation must be assigned to an active DSI staff member';
  end if;
  if auth.uid() is not null then
    if new.company_id is distinct from old.company_id
      or new.created_by is distinct from old.created_by
    then
      raise exception 'Consultation company and creator cannot be changed';
    end if;
    if new.assigned_to is distinct from old.assigned_to
      and not public.is_admin()
    then
      raise exception 'Only administrators can assign consultations';
    end if;
    if not public.is_admin()
      and old.assigned_to is distinct from auth.uid()
    then
      raise exception 'Only the assigned staff member or an administrator can update this consultation';
    end if;
  end if;
  return new;
end;
$$;

create trigger consultation_requests_protect_access
before update on public.consultation_requests
for each row execute function public.protect_consultation_request();

create or replace function public.prevent_assigned_staff_deactivation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_active = false or new.role = 'customer'::public.app_role then
    if exists (
      select 1 from public.consultation_requests r
      where r.assigned_to = old.id
    ) then
      raise exception 'Reassign this staff member consultations before deactivating or changing their role';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_protect_messaging_assignment
before update of role, is_active on public.profiles
for each row execute function public.prevent_assigned_staff_deactivation();

create or replace function public.protect_conversation_participant_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.conversation_id is distinct from old.conversation_id
    or new.profile_id is distinct from old.profile_id
  then
    raise exception 'Conversation participant identity cannot be changed';
  end if;
  return new;
end;
$$;

create trigger conversation_participants_protect_identity
before update on public.conversation_participants
for each row execute function public.protect_conversation_participant_update();

create or replace function public.sync_consultation_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  linked_conversation_id uuid;
begin
  select c.id into linked_conversation_id
  from public.conversations c
  where c.consultation_request_id = new.id;

  if linked_conversation_id is not null then
    update public.conversations
    set assigned_to = new.assigned_to,
        status = case when new.status = 'closed' then 'closed' else 'open' end
    where id = linked_conversation_id;

    if old.assigned_to is distinct from new.assigned_to then
      delete from public.conversation_participants
      where conversation_id = linked_conversation_id
        and profile_id = old.assigned_to
        and profile_id <> new.created_by;
      insert into public.conversation_participants (conversation_id, profile_id)
      values (linked_conversation_id, new.assigned_to)
      on conflict (conversation_id, profile_id) do nothing;
    end if;
  end if;
  return new;
end;
$$;

create trigger consultation_requests_sync_assignment
after update of assigned_to, status on public.consultation_requests
for each row execute function public.sync_consultation_assignment();

create or replace function public.notify_consultation_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  linked_conversation_id uuid;
  assigned_role public.app_role;
begin
  if old.assigned_to is distinct from new.assigned_to then
    select c.id into linked_conversation_id
    from public.conversations c
    where c.consultation_request_id = new.id;
    select p.role into assigned_role
    from public.profiles p
    where p.id = new.assigned_to;
    if linked_conversation_id is not null then
      insert into public.notifications (profile_id, type, title, body, link)
      values (
        new.assigned_to,
        'message',
        'Konsultasi ditugaskan kepada Anda',
        new.subject,
        case when assigned_role = 'executive'::public.app_role
          then '/portal/executive?conversation=' || linked_conversation_id
          else '/portal/dashboard?conversation=' || linked_conversation_id
        end
      );
    end if;
  end if;
  return new;
end;
$$;

create trigger consultation_requests_assignment_notify
after update of assigned_to on public.consultation_requests
for each row execute function public.notify_consultation_assignment();

create or replace function public.touch_conversation_after_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations
  set last_message_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

create trigger messages_touch_conversation
after insert on public.messages
for each row execute function public.touch_conversation_after_message();

create or replace function public.notify_messaging_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  company_name text;
  sender_role public.app_role;
begin
  if tg_table_name = 'consultation_requests' then
    select co.name into company_name
    from public.companies co
    where co.id = new.company_id;

    insert into public.notifications (profile_id, type, title, body, link)
    select p.id, 'consultation_request', 'Permintaan konsultasi baru',
      company_name || ' · ' || new.subject,
      '/portal/dashboard?request=' || new.id
    from public.profiles p
    where p.is_active
      and p.role in ('admin'::public.app_role, 'super_admin'::public.app_role);
  else
    select p.role into sender_role
    from public.profiles p
    where p.id = new.sender_id;

    insert into public.notifications (profile_id, type, title, body, link)
    select cp.profile_id, 'message',
      case when sender_role = 'customer'::public.app_role then 'Pesan baru dari pelanggan' else 'Balasan dari DSI' end,
      left(new.body, 180),
      case
        when p.role = 'customer'::public.app_role then '/portal/customer?conversation=' || new.conversation_id
        when p.role = 'executive'::public.app_role then '/portal/executive?conversation=' || new.conversation_id
        else '/portal/dashboard?conversation=' || new.conversation_id
      end
    from public.conversation_participants cp
    join public.profiles p on p.id = cp.profile_id and p.is_active
    where cp.conversation_id = new.conversation_id
      and cp.profile_id <> new.sender_id;
  end if;
  return new;
end;
$$;

create trigger consultation_requests_notify
after insert on public.consultation_requests
for each row execute function public.notify_messaging_activity();

create trigger messages_notify
after insert on public.messages
for each row execute function public.notify_messaging_activity();

create or replace function public.submit_consultation_request(
  request_subject text,
  request_description text,
  request_category text,
  request_preferred_schedule timestamptz default null
)
returns table (request_id uuid, conversation_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  actor_company_id uuid;
  assigned_staff_id uuid;
  new_request_id uuid;
  new_conversation_id uuid;
begin
  if actor_id is null or public.current_user_role() <> 'customer'::public.app_role then
    raise exception 'Only an authenticated customer can submit a consultation request';
  end if;
  if length(trim(coalesce(request_subject, ''))) not between 1 and 200
    or length(trim(coalesce(request_description, ''))) not between 1 and 10000
    or length(trim(coalesce(request_category, ''))) not between 1 and 80
  then
    raise exception 'Consultation subject, description, or category is invalid';
  end if;

  actor_company_id := public.current_user_company_id();
  if actor_company_id is null then
    raise exception 'Customer profile is not linked to a company';
  end if;

  select p.id into assigned_staff_id
  from public.profiles p
  where p.is_active
    and p.role in ('admin'::public.app_role, 'super_admin'::public.app_role)
  order by (p.role = 'super_admin'::public.app_role) desc, p.created_at
  limit 1;
  if assigned_staff_id is null then
    raise exception 'No active DSI administrator is available to receive consultation requests';
  end if;

  insert into public.consultation_requests (
    company_id, created_by, subject, description, category,
    preferred_schedule, assigned_to
  )
  values (
    actor_company_id, actor_id, trim(request_subject), trim(request_description),
    trim(request_category), request_preferred_schedule, assigned_staff_id
  )
  returning id into new_request_id;

  insert into public.conversations (
    consultation_request_id, company_id, subject, assigned_to
  )
  values (new_request_id, actor_company_id, trim(request_subject), assigned_staff_id)
  returning id into new_conversation_id;

  insert into public.conversation_participants (conversation_id, profile_id)
  values (new_conversation_id, actor_id), (new_conversation_id, assigned_staff_id);

  insert into public.messages (conversation_id, sender_id, body)
  values (new_conversation_id, actor_id, trim(request_description));

  return query select new_request_id, new_conversation_id;
end;
$$;

create or replace function public.join_conversation(target_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_company_id uuid;
begin
  if auth.uid() is null
    or public.current_user_role() is null then
    raise exception 'Authentication is required';
  end if;
  select c.company_id into target_company_id
  from public.conversations c
  where c.id = target_conversation_id;

  if target_company_id is null
    or not public.can_access_conversation(target_company_id, target_conversation_id)
  then
    raise exception 'Conversation not found or access denied';
  end if;
  if public.current_user_role() = 'customer'::public.app_role
    and target_company_id <> public.current_user_company_id()
  then
    raise exception 'Customers can only join conversations for their own company';
  end if;
  insert into public.conversation_participants (conversation_id, profile_id)
  values (target_conversation_id, auth.uid())
  on conflict (conversation_id, profile_id) do nothing;
end;
$$;

create or replace function public.mark_conversation_read(target_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_company_id uuid;
begin
  select c.company_id into target_company_id
  from public.conversations c
  where c.id = target_conversation_id;
  if target_company_id is null
    or not public.can_access_conversation(target_company_id, target_conversation_id)
  then
    raise exception 'Conversation not found or access denied';
  end if;
  insert into public.conversation_participants (conversation_id, profile_id, last_read_at)
  values (target_conversation_id, auth.uid(), now())
  on conflict (conversation_id, profile_id) do update
  set last_read_at = excluded.last_read_at;
end;
$$;

create or replace function public.update_consultation_status(
  target_request_id uuid,
  next_status public.consultation_status
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
    or public.current_user_role() is null
    or public.current_user_role() = 'customer'::public.app_role
    or not (
      public.is_admin()
      or exists (
        select 1
        from public.consultation_requests r
        where r.id = target_request_id
          and r.assigned_to = auth.uid()
      )
    )
  then
    raise exception 'Only assigned staff or administrators can update consultation status';
  end if;
  update public.consultation_requests
  set status = next_status
  where id = target_request_id;
  if not found then
    raise exception 'Consultation request not found';
  end if;
end;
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
      and p.role <> 'customer'::public.app_role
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

create or replace function public.protect_message_access()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sender_id <> auth.uid()
    or not public.can_send_conversation_message(new.conversation_id)
  then
    raise exception 'Messages must be sent by a participant in the conversation';
  end if;
  return new;
end;
$$;

create trigger messages_protect_sender
before insert on public.messages
for each row execute function public.protect_message_access();

alter table public.consultation_requests enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.message_attachments enable row level security;
alter table public.notifications enable row level security;

create policy "Customers and authorized staff can read consultation requests"
on public.consultation_requests for select
to authenticated
using (
  public.current_user_role() is not null
  and (
    public.is_admin()
    or (
      public.current_user_role() = 'customer'::public.app_role
      and company_id = public.current_user_company_id()
    )
    or assigned_to = auth.uid()
    or exists (
      select 1 from public.conversations c
      join public.conversation_participants cp on cp.conversation_id = c.id
      where c.consultation_request_id = consultation_requests.id
        and cp.profile_id = auth.uid()
    )
  )
);

create policy "Assigned staff and administrators can update consultation requests"
on public.consultation_requests for update
to authenticated
using (public.current_user_role() is not null and (public.is_admin() or assigned_to = auth.uid()))
with check (public.current_user_role() is not null and (public.is_admin() or assigned_to = auth.uid()));

create policy "Users can read permitted conversations"
on public.conversations for select
to authenticated
using (public.can_access_conversation(company_id, id));

create policy "Participants can read profiles from their conversations"
on public.profiles for select
to authenticated
using (public.can_view_conversation_profile(id));

create policy "Users can read their own conversation participation"
on public.conversation_participants for select
to authenticated
using (
  public.current_user_role() is not null
  and (
    profile_id = auth.uid()
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_participants.conversation_id
        and public.is_admin()
    )
  )
);

create policy "Users can update their own read marker"
on public.conversation_participants for update
to authenticated
using (public.current_user_role() is not null and profile_id = auth.uid())
with check (public.current_user_role() is not null and profile_id = auth.uid());

create policy "Users can read messages they can access"
on public.messages for select
to authenticated
using (
  public.current_user_role() is not null
  and exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and public.can_access_conversation(c.company_id, c.id)
  )
);

create policy "Conversation participants can send messages as themselves"
on public.messages for insert
to authenticated
with check (
  sender_id = auth.uid()
  and public.can_send_conversation_message(conversation_id)
  and exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and public.can_access_conversation(c.company_id, c.id)
  )
);

create policy "Users can read attachments they can access"
on public.message_attachments for select
to authenticated
using (
  exists (
    select 1
    from public.messages m
    join public.conversations c on c.id = m.conversation_id
    where m.id = message_attachments.message_id
      and public.can_access_conversation(c.company_id, c.id)
  )
);

create policy "Conversation participants can attach files to their messages"
on public.message_attachments for insert
to authenticated
with check (
  exists (
    select 1
    from public.messages m
    join public.conversations c on c.id = m.conversation_id
    where m.id = message_attachments.message_id
      and m.sender_id = auth.uid()
      and public.can_send_conversation_message(c.id)
      and split_part(message_attachments.storage_path, '/', 1) = c.company_id::text
      and split_part(message_attachments.storage_path, '/', 2) = c.id::text
  )
);

create policy "Users can read their own notifications"
on public.notifications for select
to authenticated
using (public.current_user_role() is not null
and profile_id = auth.uid());

create policy "Users can mark their own notifications as read"
on public.notifications for update
to authenticated
using (public.current_user_role() is not null and profile_id = auth.uid())
with check (public.current_user_role() is not null and profile_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'attachments',
  'attachments',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Conversation participants can read private attachments"
on storage.objects for select
to authenticated
using (
  bucket_id = 'attachments'
  and array_length(string_to_array(name, '/'), 1) = 3
  and public.can_access_conversation_path(
    split_part(name, '/', 1),
    split_part(name, '/', 2)
  )
);

create policy "Conversation participants can upload private attachments"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'attachments'
  and array_length(string_to_array(name, '/'), 1) = 3
  and (metadata ->> 'size')::bigint between 1 and 10485760
  and metadata ->> 'mimetype' in ('application/pdf', 'image/jpeg', 'image/png')
  and public.can_send_conversation_message_path(
    split_part(name, '/', 1),
    split_part(name, '/', 2)
  )
);

create policy "Conversation participants can remove private attachments"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'attachments'
  and array_length(string_to_array(name, '/'), 1) = 3
  and public.can_send_conversation_message_path(
    split_part(name, '/', 1),
    split_part(name, '/', 2)
  )
);

revoke all on function public.can_access_conversation(uuid, uuid) from public;
revoke all on function public.can_send_conversation_message(uuid) from public;
revoke all on function public.can_access_conversation_path(text, text) from public;
revoke all on function public.can_send_conversation_message_path(text, text) from public;
revoke all on function public.can_view_conversation_profile(uuid) from public;
revoke all on function public.submit_consultation_request(text, text, text, timestamptz) from public;
revoke all on function public.join_conversation(uuid) from public;
revoke all on function public.mark_conversation_read(uuid) from public;
revoke all on function public.update_consultation_status(uuid, public.consultation_status) from public;
revoke all on function public.assign_consultation_request(uuid, uuid) from public;
grant execute on function public.can_access_conversation(uuid, uuid) to authenticated;
grant execute on function public.can_send_conversation_message(uuid) to authenticated;
grant execute on function public.can_access_conversation_path(text, text) to authenticated;
grant execute on function public.can_send_conversation_message_path(text, text) to authenticated;
grant execute on function public.can_view_conversation_profile(uuid) to authenticated;
grant execute on function public.submit_consultation_request(text, text, text, timestamptz) to authenticated;
grant execute on function public.join_conversation(uuid) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.update_consultation_status(uuid, public.consultation_status) to authenticated;
grant execute on function public.assign_consultation_request(uuid, uuid) to authenticated;

grant select, insert, update on public.consultation_requests to authenticated;
grant select on public.conversations to authenticated;
grant select on public.conversation_participants to authenticated;
grant update (last_read_at) on public.conversation_participants to authenticated;
grant select, insert on public.messages to authenticated;
grant select, insert on public.message_attachments to authenticated;
grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'conversations'
  ) then
    alter publication supabase_realtime add table public.conversations;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'consultation_requests'
  ) then
    alter publication supabase_realtime add table public.consultation_requests;
  end if;
end
$$;
