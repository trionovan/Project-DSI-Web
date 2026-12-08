insert into public.projects (
  id, company_id, name, description, status, current_phase, progress_percent,
  start_date, target_date, project_manager_id
)
values
  (
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000001',
    'Implementasi esikatERP KABER',
    'Implementasi modul ERP dan integrasi proses kawasan berikat.',
    'active',
    'UAT',
    68,
    '2026-08-01',
    '2026-12-18',
    coalesce(
      (select p.id from public.profiles p where p.is_active and p.role = 'project_manager'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'admin'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'super_admin'::public.app_role order by p.created_at limit 1)
    )
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000002',
    'Integrasi Existing ERP',
    'Integrasi sistem ERP perusahaan dengan proses dan pelaporan esikatERP.',
    'active',
    'Development',
    42,
    '2026-09-01',
    '2026-12-29',
    coalesce(
      (select p.id from public.profiles p where p.is_active and p.role = 'project_manager'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'admin'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'super_admin'::public.app_role order by p.created_at limit 1)
    )
  )
on conflict (id) do nothing;

insert into public.project_phases (project_id, name, sort_order, status, due_date, completed_at)
values
  ('10000000-0000-4000-8000-000000000001', 'Discovery', 1, 'completed', '2026-08-15', '2026-08-14 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000001', 'Design', 2, 'completed', '2026-09-15', '2026-09-14 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000001', 'Development', 3, 'completed', '2026-11-15', '2026-11-14 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000001', 'UAT', 4, 'in_progress', '2026-12-11', null),
  ('10000000-0000-4000-8000-000000000001', 'Go Live', 5, 'pending', '2026-12-18', null),
  ('10000000-0000-4000-8000-000000000002', 'Discovery', 1, 'completed', '2026-09-10', '2026-09-09 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000002', 'Design', 2, 'completed', '2026-10-10', '2026-10-09 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000002', 'Development', 3, 'in_progress', '2026-12-15', null),
  ('10000000-0000-4000-8000-000000000002', 'UAT', 4, 'pending', '2026-12-22', null),
  ('10000000-0000-4000-8000-000000000002', 'Go Live', 5, 'pending', '2026-12-29', null)
on conflict (project_id, sort_order) do nothing;

insert into public.approvals (id, project_id, title, description, status, requested_at)
values (
  '30000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'Hasil UAT · Modul Warehouse',
  'Mohon tinjau dan setujui hasil UAT modul Warehouse.',
  'pending',
  '2026-12-01 09:00:00+07'
)
on conflict (id) do nothing;

insert into public.services (id, company_id, package_name, status, active_until)
values
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'esikatERP Kawasan Berikat', 'active', '2027-12-31'),
  ('40000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Integrasi CEISA 4.0', 'active', '2027-06-30'),
  ('40000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Support & Maintenance', 'active', '2027-12-31'),
  ('40000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000002', 'esikatERP Integrasi Existing', 'active', '2027-10-31')
on conflict (id) do nothing;

insert into public.contracts (id, company_id, number, title, start_date, end_date, status)
values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'CTR-2026-001', 'Implementasi esikatERP KABER', '2026-08-01', '2027-12-31', 'active'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'CTR-2026-002', 'Integrasi Existing ERP', '2026-09-01', '2027-10-31', 'active')
on conflict (id) do nothing;

insert into public.quotations (id, company_id, number, title, total, status, valid_until)
values
  ('60000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'PR-2026-088', 'Implementasi KABER', 284000000, 'sent', '2026-12-31'),
  ('60000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'PR-2026-087', 'SEZ / H2H INSW', 196000000, 'sent', '2026-12-31')
on conflict (id) do nothing;

insert into public.invoices (id, company_id, number, issue_date, due_date, total, status)
values
  ('70000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'INV-2026-0184', '2026-11-14', '2026-12-14', 187500000, 'unpaid'),
  ('70000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'INV-2026-0161', '2026-10-28', '2026-11-28', 125000000, 'paid'),
  ('70000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'INV-2026-0148', '2026-11-20', '2026-12-20', 95000000, 'unpaid')
on conflict (id) do nothing;

insert into public.invoice_items (id, invoice_id, description, qty, unit_price, subtotal)
values
  ('80000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', 'Implementasi esikatERP KABER', 1, 187500000, 187500000),
  ('80000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000002', 'Layanan esikatERP', 1, 125000000, 125000000),
  ('80000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000003', 'Integrasi Existing ERP', 1, 95000000, 95000000)
on conflict (id) do nothing;
