drop policy if exists "Conversation participants can attach files to their messages"
on public.message_attachments;
drop policy if exists "Authorized conversation users can attach files to their messages"
on public.message_attachments;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'attachments',
  'attachments',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Authorized conversation users can attach files to their messages"
on public.message_attachments for insert
to authenticated
with check (
  exists (
    select 1
    from public.messages m
    join public.conversations c on c.id = m.conversation_id
    where m.id = message_attachments.message_id
      and m.sender_id = auth.uid()
      and split_part(message_attachments.storage_path, '/', 1) = c.company_id::text
      and split_part(message_attachments.storage_path, '/', 2) = c.id::text
      and array_length(string_to_array(message_attachments.storage_path, '/'), 1) = 3
      and public.can_access_conversation_path(c.company_id::text, c.id::text)
  )
);

drop policy if exists "Conversation participants can upload private attachments"
on storage.objects;
drop policy if exists "Authorized conversation users can upload private attachments"
on storage.objects;

create policy "Authorized conversation users can upload private attachments"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'attachments'
  and array_length(string_to_array(name, '/'), 1) = 3
  and split_part(name, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-.+$'
  and public.can_access_conversation_path(
    split_part(name, '/', 1),
    split_part(name, '/', 2)
  )
);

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
          then '/portal/executive/konsultasi/' || linked_conversation_id
          else '/portal/konsultasi/' || linked_conversation_id
        end
      );
    end if;
  end if;
  return new;
end;
$$;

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
      '/portal/konsultasi?request=' || new.id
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
        when p.role = 'customer'::public.app_role then '/portal/customer/konsultasi/' || new.conversation_id
        when p.role = 'executive'::public.app_role then '/portal/executive/konsultasi/' || new.conversation_id
        else '/portal/konsultasi/' || new.conversation_id
      end
    from public.conversation_participants cp
    join public.profiles p on p.id = cp.profile_id and p.is_active
    where cp.conversation_id = new.conversation_id
      and cp.profile_id <> new.sender_id;
  end if;
  return new;
end;
$$;
