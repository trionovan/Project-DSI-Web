create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  amount numeric(16, 2) not null check (amount > 0),
  method text not null check (length(trim(method)) between 1 and 60),
  proof_file_path text not null,
  status text not null default 'submitted'
    check (status in ('submitted', 'verified', 'rejected')),
  submitted_by uuid not null references public.profiles(id) on delete restrict,
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  created_by uuid not null references public.profiles(id) on delete restrict,
  subject text not null check (length(trim(subject)) between 1 and 200),
  description text not null check (length(trim(description)) between 1 and 10000),
  category text not null check (length(trim(category)) between 1 and 80),
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'waiting_customer', 'resolved', 'closed')),
  assigned_to uuid references public.profiles(id) on delete set null,
  resolution text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table if not exists public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (length(trim(body)) between 1 and 10000),
  is_internal_note boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.ticket_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.ticket_messages(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (length(trim(file_name)) between 1 and 255),
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
  size bigint not null check (size between 1 and 10485760),
  created_at timestamptz not null default now()
);

create index if not exists payments_invoice_created_idx
  on public.payments(invoice_id, created_at desc);
create unique index if not exists payments_one_submitted_per_invoice_idx
  on public.payments(invoice_id)
  where status = 'submitted';
create index if not exists payments_status_created_idx
  on public.payments(status, created_at desc);
create index if not exists support_tickets_company_created_idx
  on public.support_tickets(company_id, created_at desc);
create index if not exists support_tickets_assignee_status_idx
  on public.support_tickets(assigned_to, status, updated_at desc);
create index if not exists ticket_messages_ticket_created_idx
  on public.ticket_messages(ticket_id, created_at);
create index if not exists ticket_attachments_message_idx
  on public.ticket_attachments(message_id);

alter table public.audit_logs
  drop constraint if exists audit_logs_table_name_check;
alter table public.audit_logs
  add constraint audit_logs_table_name_check
  check (table_name in (
    'companies',
    'profiles',
    'invoices',
    'payments',
    'projects',
    'consultation_requests',
    'support_tickets'
  ));

alter table public.notifications
  drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check
  check (type in (
    'consultation_request',
    'message',
    'payment_status',
    'support_ticket',
    'ticket_message',
    'ticket_status'
  ));

create or replace function public.can_access_support_ticket(target_ticket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_role() is not null
    and exists (
      select 1
      from public.support_tickets t
      where t.id = target_ticket_id
        and (
          public.is_admin()
          or (
            public.current_user_role() = 'customer'::public.app_role
            and t.company_id = public.current_user_company_id()
            and t.created_by = auth.uid()
          )
          or (
            public.current_user_role() = 'technical_support'::public.app_role
            and t.assigned_to = auth.uid()
          )
        )
    )
$$;

create or replace function public.ticket_attachment_path_is_registered(target_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ticket_attachments a
    where a.storage_path = target_path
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
          public.is_admin()
          or public.current_user_role() = 'finance'::public.app_role
          or (
            public.current_user_role() = 'customer'::public.app_role
            and i.company_id = public.current_user_company_id()
          )
        )
    )
$$;

create or replace function public.can_access_payment_proof_path(
  target_company_id text,
  target_invoice_id text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_role() is not null
    and exists (
      select 1
      from public.invoices i
      where i.id::text = target_invoice_id
        and i.company_id::text = target_company_id
        and (
          public.is_admin()
          or public.current_user_role() = 'finance'::public.app_role
          or (
            public.current_user_role() = 'customer'::public.app_role
            and i.company_id = public.current_user_company_id()
          )
        )
    )
$$;

create or replace function public.can_read_payment_proof_path(
  target_company_id text,
  target_invoice_id text,
  target_path text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_access_payment_proof_path(target_company_id, target_invoice_id)
    and exists (
      select 1 from public.payments p
      where p.invoice_id::text = target_invoice_id
        and p.proof_file_path = target_path
    )
$$;

create or replace function public.can_access_ticket_attachment_path(
  target_company_id text,
  target_ticket_id text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.support_tickets t
    where t.id::text = target_ticket_id
      and t.company_id::text = target_company_id
      and public.can_access_support_ticket(t.id)
  )
$$;

create or replace function public.can_read_ticket_attachment_path(
  target_company_id text,
  target_ticket_id text,
  target_path text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_access_ticket_attachment_path(target_company_id, target_ticket_id)
    and exists (
      select 1
      from public.ticket_attachments a
      join public.ticket_messages m on m.id = a.message_id
      where a.storage_path = target_path
        and m.ticket_id::text = target_ticket_id
        and (
          not m.is_internal_note
          or public.current_user_role() in (
            'technical_support'::public.app_role, 'admin'::public.app_role, 'super_admin'::public.app_role
          )
        )
    )
$$;

create or replace function public.list_business_assignees()
returns table (id uuid, full_name text, role public.app_role)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.current_user_role() is null
    or not (
      public.is_admin()
      or public.current_user_role() = 'project_manager'::public.app_role
    )
  then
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
  actor_role public.app_role := public.current_user_role();
  assigned_manager_id uuid := target_project_manager_id;
  new_project_id uuid;
begin
  if actor_id is null
    or actor_role is null
    or not (
      public.is_admin()
      or actor_role = 'project_manager'::public.app_role
    )
  then
    raise exception 'Only active administrators and project managers can create projects';
  end if;
  if length(trim(coalesce(target_name, ''))) not between 1 and 200 then
    raise exception 'Project name must contain between 1 and 200 characters';
  end if;
  if not exists (
    select 1 from public.companies c
    where c.id = target_company_id and c.is_active
  ) then
    raise exception 'Select an active company';
  end if;
  if actor_role = 'project_manager'::public.app_role then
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
    or public.current_user_role() is distinct from 'customer'::public.app_role
    or target_decision is null
    or target_decision not in ('approved', 'rejected')
  then
    raise exception 'Only active customers can approve or reject an approval';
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
    or public.current_user_role() is null
    or not (
      public.is_admin()
      or public.current_user_role() = 'finance'::public.app_role
    )
  then
    raise exception 'Only active finance staff and administrators can create invoices';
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
  if not exists (
    select 1 from public.companies c
    where c.id = target_company_id and c.is_active
  ) then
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

create or replace function public.set_finance_support_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.submit_invoice_payment(
  target_invoice_id uuid,
  target_method text,
  target_proof_path text,
  target_file_name text,
  target_mime_type text,
  target_size bigint,
  target_notes text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_company uuid;
  invoice_total numeric(16, 2);
  payment_id uuid;
begin
  if auth.uid() is null
    or public.current_user_role() is distinct from 'customer'::public.app_role
  then
    raise exception 'Only a customer can submit payment proof';
  end if;
  if length(trim(coalesce(target_method, ''))) not between 1 and 60 then
    raise exception 'Payment method is required';
  end if;
  if length(trim(coalesce(target_file_name, ''))) not between 1 and 255 then
    raise exception 'Payment proof file name is required';
  end if;
  if target_mime_type not in ('application/pdf', 'image/jpeg', 'image/png')
    or target_size not between 1 and 10485760
  then
    raise exception 'Payment proof must be a PDF, JPG, or PNG up to 10 MB';
  end if;

  select i.company_id, i.total
  into target_company, invoice_total
  from public.invoices i
  where i.id = target_invoice_id
    and i.company_id = public.current_user_company_id()
    and i.status in ('unpaid', 'overdue');
  if not found then
    raise exception 'Invoice not found or is not awaiting payment';
  end if;
  if target_proof_path !~ (
    '^' || target_company::text || '/' || target_invoice_id::text
    || '/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-.+$'
  ) or array_length(string_to_array(target_proof_path, '/'), 1) <> 3 then
    raise exception 'Invalid payment proof storage path';
  end if;
  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'payment-proofs'
      and o.name = target_proof_path
  ) then
    raise exception 'Uploaded payment proof was not found';
  end if;
  if exists (
    select 1 from public.payments p
    where p.invoice_id = target_invoice_id
      and p.status = 'submitted'
  ) then
    raise exception 'This invoice already has a payment awaiting verification';
  end if;

  insert into public.payments (
    invoice_id, amount, method, proof_file_path, status, submitted_by, notes
  )
  values (
    target_invoice_id,
    invoice_total,
    trim(target_method),
    target_proof_path,
    'submitted',
    auth.uid(),
    left(coalesce(target_notes, ''), 2000)
  )
  returning id into payment_id;

  update public.invoices
  set status = 'pending_verification'
  where id = target_invoice_id;
  return payment_id;
end;
$$;

create or replace function public.review_invoice_payment(
  target_payment_id uuid,
  target_decision text,
  target_notes text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_invoice_id uuid;
begin
  if auth.uid() is null
    or public.current_user_role() is null
    or not (
      public.is_admin()
      or public.current_user_role() = 'finance'::public.app_role
    )
    or target_decision is null
    or target_decision not in ('verified', 'rejected')
  then
    raise exception 'Only finance staff and administrators can review payments';
  end if;

  update public.payments p
  set status = target_decision,
      verified_by = auth.uid(),
      verified_at = now(),
      notes = case when trim(coalesce(target_notes, '')) = '' then p.notes
        else left(concat_ws(E'\n', nullif(p.notes, ''), 'Review: ' || trim(target_notes)), 2000) end
  where p.id = target_payment_id
    and p.status = 'submitted'
  returning p.invoice_id into target_invoice_id;
  if not found then
    raise exception 'Payment not found or already reviewed';
  end if;

  update public.invoices
  set status = case when target_decision = 'verified' then 'paid' else 'unpaid' end
  where id = target_invoice_id;
end;
$$;

create or replace function public.create_support_ticket(
  target_subject text,
  target_description text,
  target_category text,
  target_priority text default 'normal'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_ticket_id uuid;
begin
  if auth.uid() is null
    or public.current_user_role() is distinct from 'customer'::public.app_role
    or public.current_user_company_id() is null
  then
    raise exception 'Only a customer linked to a company can create a support ticket';
  end if;
  if length(trim(coalesce(target_subject, ''))) not between 1 and 200
    or length(trim(coalesce(target_description, ''))) not between 1 and 10000
    or length(trim(coalesce(target_category, ''))) not between 1 and 80
    or target_priority not in ('low', 'normal', 'high', 'urgent')
  then
    raise exception 'Ticket subject, description, category, or priority is invalid';
  end if;

  insert into public.support_tickets (
    company_id, created_by, subject, description, category, priority
  )
  values (
    public.current_user_company_id(),
    auth.uid(),
    trim(target_subject),
    trim(target_description),
    trim(target_category),
    target_priority
  )
  returning id into created_ticket_id;

  insert into public.ticket_messages (ticket_id, sender_id, body)
  values (created_ticket_id, auth.uid(), trim(target_description));
  return created_ticket_id;
end;
$$;

create or replace function public.reply_support_ticket(
  target_ticket_id uuid,
  target_body text,
  target_internal_note boolean default false,
  target_attachments jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  ticket_row public.support_tickets%rowtype;
  new_message_id uuid;
  attachment jsonb;
  attachment_path text;
  attachment_name text;
  attachment_mime text;
  attachment_size bigint;
  attachment_count integer := 0;
begin
  select * into ticket_row
  from public.support_tickets t
  where t.id = target_ticket_id
    and public.can_access_support_ticket(t.id);
  if not found then
    raise exception 'Support ticket not found or not available to this account';
  end if;
  if jsonb_typeof(target_attachments) is distinct from 'array' then
    raise exception 'Ticket attachments must be a JSON array';
  end if;
  if target_internal_note
    and public.current_user_role() not in ('technical_support'::public.app_role, 'admin'::public.app_role, 'super_admin'::public.app_role)
  then
    raise exception 'Customers cannot create internal notes';
  end if;
  if ticket_row.status in ('resolved', 'closed')
    and public.current_user_role() = 'customer'::public.app_role
  then
    raise exception 'This ticket is closed for customer replies';
  end if;
  if length(trim(coalesce(target_body, ''))) = 0 and jsonb_array_length(target_attachments) = 0 then
    raise exception 'Write a reply or attach a file';
  end if;
  if length(coalesce(target_body, '')) > 10000 then
    raise exception 'Ticket reply is too long';
  end if;

  insert into public.ticket_messages (ticket_id, sender_id, body, is_internal_note)
  values (
    target_ticket_id,
    auth.uid(),
    coalesce(nullif(trim(target_body), ''), 'Lampiran'),
    target_internal_note
  )
  returning id into new_message_id;

  for attachment in select value from jsonb_array_elements(target_attachments)
  loop
    attachment_path := attachment ->> 'storage_path';
    attachment_name := attachment ->> 'file_name';
    attachment_mime := attachment ->> 'mime_type';
    attachment_size := (attachment ->> 'size')::bigint;
    if attachment_path !~ (
      '^' || ticket_row.company_id::text || '/' || target_ticket_id::text
      || '/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-.+$'
    )
      or array_length(string_to_array(attachment_path, '/'), 1) <> 3
      or attachment_mime not in ('application/pdf', 'image/jpeg', 'image/png')
      or attachment_size not between 1 and 10485760
      or length(trim(coalesce(attachment_name, ''))) not between 1 and 255
      or not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'ticket-attachments'
          and o.name = attachment_path
      )
    then
      raise exception 'Ticket attachment metadata is invalid or file is missing';
    end if;
    insert into public.ticket_attachments (
      message_id, storage_path, file_name, mime_type, size
    )
    values (
      new_message_id, attachment_path, attachment_name, attachment_mime, attachment_size
    );
    attachment_count := attachment_count + 1;
    if attachment_count > 5 then
      raise exception 'A maximum of five files can be attached to a ticket reply';
    end if;
  end loop;

  update public.support_tickets
  set updated_at = now()
  where id = target_ticket_id;
  return new_message_id;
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
  if target_assignee_id is not null
    and public.is_admin()
    and not exists (
      select 1 from public.profiles p
      where p.id = target_assignee_id
        and p.is_active
        and p.role = 'technical_support'::public.app_role
    )
  then
    raise exception 'Assignee must be an active technical support user';
  end if;
  if target_assignee_id is not null and not public.is_admin() then
    raise exception 'Only administrators can assign support tickets';
  end if;

  update public.support_tickets t
  set status = coalesce(target_status, t.status),
      priority = coalesce(target_priority, t.priority),
      resolution = coalesce(target_resolution, t.resolution),
      assigned_to = case when public.is_admin() and target_assignee_id is not null
        then target_assignee_id else t.assigned_to end,
      resolved_at = case
        when target_status = 'resolved' then coalesce(t.resolved_at, now())
        when target_status in ('open', 'in_progress', 'waiting_customer') then null
        else t.resolved_at
      end
  where t.id = target_ticket_id;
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
    and p.role = 'technical_support'::public.app_role
  order by p.full_name
$$;

create or replace function public.notify_payment_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  invoice_number text;
  customer_id uuid;
begin
  select i.number into invoice_number
  from public.invoices i where i.id = new.invoice_id;
  if tg_op = 'INSERT' then
    insert into public.notifications (profile_id, type, title, body, link)
    select p.id, 'payment_status', 'Bukti pembayaran perlu diverifikasi',
      invoice_number, '/portal/finance'
    from public.profiles p
    where p.is_active and p.role in (
      'finance'::public.app_role, 'admin'::public.app_role, 'super_admin'::public.app_role
    );
  elsif old.status is distinct from new.status then
    select p.id into customer_id from public.profiles p where p.id = new.submitted_by;
    insert into public.notifications (profile_id, type, title, body, link)
    values (
      customer_id,
      'payment_status',
      case when new.status = 'verified' then 'Pembayaran berhasil diverifikasi' else 'Bukti pembayaran ditolak' end,
      invoice_number,
      '/portal/customer/billing'
    );
  end if;
  return new;
end;
$$;

create or replace function public.notify_ticket_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ticket_row public.support_tickets%rowtype;
  recipient_id uuid;
  recipient_role public.app_role;
  notification_title text;
  notification_link text;
begin
  select * into ticket_row
  from public.support_tickets t where t.id = new.ticket_id;
  if new.is_internal_note then
    return new;
  end if;

  if new.sender_id = ticket_row.created_by then
    notification_title := 'Balasan baru pada tiket support';
    for recipient_id, recipient_role in
      select p.id, p.role from public.profiles p
      where p.is_active and (
        p.id = ticket_row.assigned_to
        or p.role in ('admin'::public.app_role, 'super_admin'::public.app_role)
      )
    loop
      notification_link := case when recipient_role = 'customer'::public.app_role
        then '/portal/customer/support?ticket=' || ticket_row.id
        else '/portal/support?ticket=' || ticket_row.id end;
      insert into public.notifications (profile_id, type, title, body, link)
      values (recipient_id, 'ticket_message', notification_title, left(new.body, 180), notification_link);
    end loop;
  else
    notification_link := '/portal/customer/support?ticket=' || ticket_row.id;
    insert into public.notifications (profile_id, type, title, body, link)
    values (
      ticket_row.created_by,
      'ticket_message',
      'Balasan baru dari tim support',
      left(new.body, 180),
      notification_link
    );
  end if;
  return new;
end;
$$;

create or replace function public.notify_ticket_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status is distinct from new.status then
    insert into public.notifications (profile_id, type, title, body, link)
    values (
      new.created_by,
      'ticket_status',
      'Status tiket diperbarui',
      new.subject || ' · ' || new.status,
      '/portal/customer/support?ticket=' || new.id
    );
  end if;
  if old.assigned_to is distinct from new.assigned_to and new.assigned_to is not null then
    insert into public.notifications (profile_id, type, title, body, link)
    values (
      new.assigned_to,
      'support_ticket',
      'Tiket support ditugaskan kepada Anda',
      new.subject,
      '/portal/support?ticket=' || new.id
    );
  end if;
  return new;
end;
$$;

alter table public.payments enable row level security;
alter table public.support_tickets enable row level security;
alter table public.ticket_messages enable row level security;
alter table public.ticket_attachments enable row level security;

drop policy if exists "Customers and finance can read permitted payments" on public.payments;
create policy "Customers and finance can read permitted payments"
on public.payments for select to authenticated
using (
  public.is_admin()
  or public.current_user_role() = 'finance'::public.app_role
  or (
    public.current_user_role() = 'customer'::public.app_role
    and exists (
      select 1 from public.invoices i
      where i.id = payments.invoice_id
        and i.company_id = public.current_user_company_id()
    )
  )
);

drop policy if exists "Customers and support staff can read permitted tickets" on public.support_tickets;
create policy "Customers and support staff can read permitted tickets"
on public.support_tickets for select to authenticated
using (public.can_access_support_ticket(id));

drop policy if exists "Ticket participants can read visible messages" on public.ticket_messages;
create policy "Ticket participants can read visible messages"
on public.ticket_messages for select to authenticated
using (
  public.can_access_support_ticket(ticket_id)
  and (
    not is_internal_note
    or public.current_user_role() in (
      'technical_support'::public.app_role, 'admin'::public.app_role, 'super_admin'::public.app_role
    )
  )
);

drop policy if exists "Ticket participants can read attachments" on public.ticket_attachments;
create policy "Ticket participants can read attachments"
on public.ticket_attachments for select to authenticated
using (
  exists (
    select 1 from public.ticket_messages m
    where m.id = ticket_attachments.message_id
      and public.can_access_support_ticket(m.ticket_id)
      and (
        not m.is_internal_note
        or public.current_user_role() in (
          'technical_support'::public.app_role, 'admin'::public.app_role, 'super_admin'::public.app_role
        )
      )
  )
);

drop policy if exists "Finance and administrators can update invoices" on public.invoices;
drop policy if exists "Finance and administrators can manage invoices" on public.invoices;
drop policy if exists "Users can read permitted invoices" on public.invoices;
create policy "Users can read permitted invoices"
on public.invoices for select to authenticated
using (
  public.is_admin()
  or public.current_user_role() = 'finance'::public.app_role
  or (
    public.current_user_role() = 'customer'::public.app_role
    and company_id = public.current_user_company_id()
  )
);
grant select on public.invoices to authenticated;
revoke insert, update, delete on public.invoices from authenticated;

drop trigger if exists payments_set_updated_at on public.payments;
create trigger payments_set_updated_at
before update on public.payments
for each row execute function public.set_finance_support_updated_at();
drop trigger if exists support_tickets_set_updated_at on public.support_tickets;
create trigger support_tickets_set_updated_at
before update on public.support_tickets
for each row execute function public.set_finance_support_updated_at();
drop trigger if exists payments_audit_status on public.payments;
create trigger payments_audit_status
after update of status on public.payments
for each row when (old.status is distinct from new.status)
execute function public.write_audit_log();
drop trigger if exists invoices_audit_status on public.invoices;
create trigger invoices_audit_status
after update of status on public.invoices
for each row when (old.status is distinct from new.status)
execute function public.write_audit_log();
drop trigger if exists projects_audit_status on public.projects;
create trigger projects_audit_status
after update of status on public.projects
for each row when (old.status is distinct from new.status)
execute function public.write_audit_log();
drop trigger if exists consultation_requests_audit_status on public.consultation_requests;
create trigger consultation_requests_audit_status
after update of status on public.consultation_requests
for each row when (old.status is distinct from new.status)
execute function public.write_audit_log();
drop trigger if exists support_tickets_audit_status on public.support_tickets;
create trigger support_tickets_audit_status
after update of status on public.support_tickets
for each row when (old.status is distinct from new.status)
execute function public.write_audit_log();
drop trigger if exists payments_notify on public.payments;
create trigger payments_notify
after insert or update of status on public.payments
for each row execute function public.notify_payment_activity();
drop trigger if exists ticket_messages_notify on public.ticket_messages;
create trigger ticket_messages_notify
after insert on public.ticket_messages
for each row execute function public.notify_ticket_message();
drop trigger if exists support_tickets_notify on public.support_tickets;
create trigger support_tickets_notify
after update of status, assigned_to on public.support_tickets
for each row execute function public.notify_ticket_status();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('payment-proofs', 'payment-proofs', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png']),
  ('ticket-attachments', 'ticket-attachments', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Customers can upload payment proofs for own invoices" on storage.objects;
create policy "Customers can upload payment proofs for own invoices"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'payment-proofs'
  and array_length(string_to_array(name, '/'), 1) = 3
  and split_part(name, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-.+$'
  and public.current_user_role() = 'customer'::public.app_role
  and public.can_access_payment_proof_path(split_part(name, '/', 1), split_part(name, '/', 2))
  and exists (
    select 1 from public.invoices i
    where i.id::text = split_part(name, '/', 2)
      and i.status in ('unpaid', 'overdue')
  )
);
drop policy if exists "Customers and finance can read payment proofs" on storage.objects;
create policy "Customers and finance can read payment proofs"
on storage.objects for select to authenticated
using (
  bucket_id = 'payment-proofs'
  and array_length(string_to_array(name, '/'), 1) = 3
  and public.can_read_payment_proof_path(split_part(name, '/', 1), split_part(name, '/', 2), name)
);
drop policy if exists "Customers can remove unsubmitted payment proof uploads" on storage.objects;
create policy "Customers can remove unsubmitted payment proof uploads"
on storage.objects for delete to authenticated
using (
  bucket_id = 'payment-proofs'
  and array_length(string_to_array(name, '/'), 1) = 3
  and public.current_user_role() = 'customer'::public.app_role
  and public.can_access_payment_proof_path(split_part(name, '/', 1), split_part(name, '/', 2))
  and not exists (
    select 1 from public.payments p where p.proof_file_path = name
  )
);

drop policy if exists "Ticket participants can upload ticket attachments" on storage.objects;
create policy "Ticket participants can upload ticket attachments"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'ticket-attachments'
  and array_length(string_to_array(name, '/'), 1) = 3
  and split_part(name, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-.+$'
  and public.can_access_ticket_attachment_path(split_part(name, '/', 1), split_part(name, '/', 2))
);
drop policy if exists "Ticket participants can read ticket attachments" on storage.objects;
create policy "Ticket participants can read ticket attachments"
on storage.objects for select to authenticated
using (
  bucket_id = 'ticket-attachments'
  and array_length(string_to_array(name, '/'), 1) = 3
  and public.can_read_ticket_attachment_path(split_part(name, '/', 1), split_part(name, '/', 2), name)
);
drop policy if exists "Ticket participants can remove unsubmitted attachments" on storage.objects;
create policy "Ticket participants can remove unsubmitted attachments"
on storage.objects for delete to authenticated
using (
  bucket_id = 'ticket-attachments'
  and array_length(string_to_array(name, '/'), 1) = 3
  and public.can_access_ticket_attachment_path(split_part(name, '/', 1), split_part(name, '/', 2))
  and not public.ticket_attachment_path_is_registered(name)
);

revoke all on function public.can_access_support_ticket(uuid) from public;
revoke all on function public.can_access_payment_proof_path(text, text) from public;
revoke all on function public.can_read_payment_proof_path(text, text, text) from public;
revoke all on function public.can_access_ticket_attachment_path(text, text) from public;
revoke all on function public.can_read_ticket_attachment_path(text, text, text) from public;
revoke all on function public.ticket_attachment_path_is_registered(text) from public;
revoke all on function public.business_can_access_invoice(uuid) from public;
revoke all on function public.submit_invoice_payment(uuid, text, text, text, text, bigint, text) from public;
revoke all on function public.review_invoice_payment(uuid, text, text) from public;
revoke all on function public.create_support_ticket(text, text, text, text) from public;
revoke all on function public.reply_support_ticket(uuid, text, boolean, jsonb) from public;
revoke all on function public.manage_support_ticket(uuid, text, text, text, uuid) from public;
revoke all on function public.list_support_assignees() from public;
grant execute on function public.can_access_support_ticket(uuid) to authenticated;
grant execute on function public.can_access_payment_proof_path(text, text) to authenticated;
grant execute on function public.can_read_payment_proof_path(text, text, text) to authenticated;
grant execute on function public.can_access_ticket_attachment_path(text, text) to authenticated;
grant execute on function public.can_read_ticket_attachment_path(text, text, text) to authenticated;
grant execute on function public.ticket_attachment_path_is_registered(text) to authenticated;
grant execute on function public.business_can_access_invoice(uuid) to authenticated;
grant execute on function public.submit_invoice_payment(uuid, text, text, text, text, bigint, text) to authenticated;
grant execute on function public.review_invoice_payment(uuid, text, text) to authenticated;
grant execute on function public.create_support_ticket(text, text, text, text) to authenticated;
grant execute on function public.reply_support_ticket(uuid, text, boolean, jsonb) to authenticated;
grant execute on function public.manage_support_ticket(uuid, text, text, text, uuid) to authenticated;
grant execute on function public.list_support_assignees() to authenticated;

grant select on public.payments to authenticated;
grant select on public.support_tickets to authenticated;
grant select on public.ticket_messages to authenticated;
grant select on public.ticket_attachments to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'support_tickets'
  ) then
    alter publication supabase_realtime add table public.support_tickets;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'ticket_messages'
  ) then
    alter publication supabase_realtime add table public.ticket_messages;
  end if;
end
$$;
