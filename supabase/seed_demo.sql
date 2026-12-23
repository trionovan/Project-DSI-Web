-- =====================================================================
-- seed_demo_lengkap.sql : data demo esikatERP (versi lengkap)
-- Jalankan di Supabase SQL Editor dengan role: postgres
-- Pakai file ini MENGGANTIKAN seed_0004.sql (jangan dijalankan dua-duanya).
-- Aman dijalankan ulang (on conflict do nothing). Semua data hanya DEMO.
-- Akun login hanya ada untuk PT Nusantara Tekstil (May Lin) dan
-- PT Sinar Elektronik (Budi). Bintang Packaging dan Garmen Jaya hanya
-- terlihat dari sisi admin sampai akun customer-nya dibuat.
-- =====================================================================

-- 1. PERUSAHAAN (2 lama + 2 baru)
insert into public.companies (id, code, name)
values
  ('00000000-0000-4000-8000-000000000001', 'nusantara-tekstil', 'PT Nusantara Tekstil'),
  ('00000000-0000-4000-8000-000000000002', 'sinar-elektronik', 'PT Sinar Elektronik'),
  ('00000000-0000-4000-8000-000000000003', 'bintang-packaging', 'PT Bintang Packaging'),
  ('00000000-0000-4000-8000-000000000004', 'garmen-jaya', 'PT Garmen Jaya')
on conflict (code) do update
set name = excluded.name,
    is_active = true;

-- 2. PROYEK (5 proyek, status bervariasi, 1 proyek sudah lewat target)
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
    'active', 'UAT', 68, '2026-08-01', '2026-12-18',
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
    'active', 'Development', 42, '2026-09-01', '2026-12-29',
    coalesce(
      (select p.id from public.profiles p where p.is_active and p.role = 'project_manager'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'admin'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'super_admin'::public.app_role order by p.created_at limit 1)
    )
  ),
  (
    '10000000-0000-4000-8000-000000000003',
    '00000000-0000-4000-8000-000000000003',
    'SEZ / H2H INSW',
    'Implementasi proses KEK dan integrasi host-to-host INSW.',
    'active', 'UAT', 81, '2026-07-15', '2026-12-11',
    coalesce(
      (select p.id from public.profiles p where p.is_active and p.role = 'project_manager'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'admin'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'super_admin'::public.app_role order by p.created_at limit 1)
    )
  ),
  (
    '10000000-0000-4000-8000-000000000004',
    '00000000-0000-4000-8000-000000000001',
    'Modul Customs Reporting CEISA 4.0',
    'Pengembangan modul pelaporan kepabeanan dan integrasi CEISA 4.0.',
    'completed', 'Go Live', 100, '2026-02-01', '2026-07-31',
    coalesce(
      (select p.id from public.profiles p where p.is_active and p.role = 'project_manager'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'admin'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'super_admin'::public.app_role order by p.created_at limit 1)
    )
  ),
  (
    '10000000-0000-4000-8000-000000000005',
    '00000000-0000-4000-8000-000000000004',
    'Gudang Berikat & Inventory',
    'Implementasi modul gudang berikat dan manajemen inventory.',
    'active', 'Design', 25, '2026-11-01', '2027-03-31',
    coalesce(
      (select p.id from public.profiles p where p.is_active and p.role = 'project_manager'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'admin'::public.app_role order by p.created_at limit 1),
      (select p.id from public.profiles p where p.is_active and p.role = 'super_admin'::public.app_role order by p.created_at limit 1)
    )
  )
on conflict (id) do nothing;

-- 3. TAHAPAN PROYEK
insert into public.project_phases (project_id, name, sort_order, status, due_date, completed_at)
values
  -- Nusantara: KABER
  ('10000000-0000-4000-8000-000000000001', 'Discovery',   1, 'completed',   '2026-08-15', '2026-08-14 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000001', 'Design',      2, 'completed',   '2026-09-15', '2026-09-14 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000001', 'Development', 3, 'completed',   '2026-11-15', '2026-11-14 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000001', 'UAT',         4, 'in_progress', '2026-12-11', null),
  ('10000000-0000-4000-8000-000000000001', 'Go Live',     5, 'pending',     '2026-12-18', null),
  -- Sinar: Integrasi Existing ERP
  ('10000000-0000-4000-8000-000000000002', 'Discovery',   1, 'completed',   '2026-09-10', '2026-09-09 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000002', 'Design',      2, 'completed',   '2026-10-10', '2026-10-09 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000002', 'Development', 3, 'in_progress', '2026-12-15', null),
  ('10000000-0000-4000-8000-000000000002', 'UAT',         4, 'pending',     '2026-12-22', null),
  ('10000000-0000-4000-8000-000000000002', 'Go Live',     5, 'pending',     '2026-12-29', null),
  -- Bintang: SEZ / H2H INSW (lewat target)
  ('10000000-0000-4000-8000-000000000003', 'Discovery',   1, 'completed',   '2026-08-01', '2026-07-31 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000003', 'Design',      2, 'completed',   '2026-09-01', '2026-08-30 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000003', 'Development', 3, 'completed',   '2026-11-01', '2026-10-30 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000003', 'UAT',         4, 'in_progress', '2026-12-05', null),
  ('10000000-0000-4000-8000-000000000003', 'Go Live',     5, 'pending',     '2026-12-11', null),
  -- Nusantara: Customs Reporting (selesai)
  ('10000000-0000-4000-8000-000000000004', 'Discovery',   1, 'completed',   '2026-02-20', '2026-02-18 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000004', 'Design',      2, 'completed',   '2026-03-31', '2026-03-28 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000004', 'Development', 3, 'completed',   '2026-06-15', '2026-06-12 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000004', 'UAT',         4, 'completed',   '2026-07-15', '2026-07-14 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000004', 'Go Live',     5, 'completed',   '2026-07-31', '2026-07-30 10:00:00+07'),
  -- Garmen Jaya: Gudang Berikat (baru mulai)
  ('10000000-0000-4000-8000-000000000005', 'Discovery',   1, 'completed',   '2026-11-20', '2026-11-19 10:00:00+07'),
  ('10000000-0000-4000-8000-000000000005', 'Design',      2, 'in_progress', '2027-01-15', null),
  ('10000000-0000-4000-8000-000000000005', 'Development', 3, 'pending',     '2027-02-28', null),
  ('10000000-0000-4000-8000-000000000005', 'UAT',         4, 'pending',     '2027-03-20', null),
  ('10000000-0000-4000-8000-000000000005', 'Go Live',     5, 'pending',     '2027-03-31', null)
on conflict (project_id, sort_order) do nothing;

-- 4. APPROVAL (2 menunggu keputusan, 1 sudah disetujui)
insert into public.approvals (id, project_id, title, description, status, requested_at, decided_at)
values
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001',
   'Hasil UAT · Modul Warehouse', 'Mohon tinjau dan setujui hasil UAT modul Warehouse.',
   'pending', '2026-12-01 09:00:00+07', null),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003',
   'Hasil UAT · Integrasi H2H INSW', 'Mohon tinjau dan setujui hasil UAT integrasi H2H INSW.',
   'pending', '2026-12-04 10:00:00+07', null),
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004',
   'Serah terima · Customs Reporting', 'Persetujuan serah terima modul Customs Reporting CEISA 4.0.',
   'approved', '2026-07-20 09:00:00+07', '2026-07-22 14:00:00+07')
on conflict (id) do nothing;

-- 5. LAYANAN AKTIF
insert into public.services (id, company_id, package_name, status, active_until)
values
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'esikatERP Kawasan Berikat',    'active', '2027-12-31'),
  ('40000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Integrasi CEISA 4.0',          'active', '2027-06-30'),
  ('40000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Support & Maintenance',        'active', '2027-12-31'),
  ('40000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000002', 'esikatERP Integrasi Existing', 'active', '2027-10-31'),
  ('40000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000003', 'esikatERP SEZ / H2H INSW',     'active', '2027-11-30'),
  ('40000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000004', 'esikatERP Gudang Berikat',     'active', '2027-09-30')
on conflict (id) do nothing;

-- 6. KONTRAK
insert into public.contracts (id, company_id, number, title, start_date, end_date, status)
values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'CTR-2026-001', 'Implementasi esikatERP KABER',   '2026-08-01', '2027-12-31', 'active'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'CTR-2026-002', 'Integrasi Existing ERP',         '2026-09-01', '2027-10-31', 'active'),
  ('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'CTR-2026-003', 'Implementasi SEZ / H2H INSW',    '2026-07-15', '2027-11-30', 'active'),
  ('50000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004', 'CTR-2026-004', 'Implementasi Gudang Berikat',    '2026-11-01', '2027-09-30', 'active')
on conflict (id) do nothing;

-- 7. QUOTATION (semua status terisi: draft, sent, accepted, rejected, expired)
insert into public.quotations (id, company_id, number, title, total, status, valid_until)
values
  ('60000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'PR-2026-088', 'Implementasi KABER',                    284000000, 'sent',     '2026-12-31'),
  ('60000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'PR-2026-087', 'SEZ / H2H INSW',                       196000000, 'sent',     '2026-12-31'),
  ('60000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004', 'PR-2026-089', 'Gudang Berikat & Inventory',           158000000, 'accepted', '2026-11-15'),
  ('60000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', 'PR-2026-090', 'Perpanjangan Support & Maintenance 2028', 48000000, 'draft',    '2027-01-31'),
  ('60000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000002', 'PR-2026-091', 'Modul Tambahan Warehouse',              72000000, 'rejected', '2026-12-15'),
  ('60000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000003', 'PR-2026-086', 'Training & Onboarding Pengguna',        35000000, 'expired',  '2026-11-30')
on conflict (id) do nothing;

-- 8. INVOICE (3 lunas, 4 belum dibayar)
insert into public.invoices (id, company_id, number, issue_date, due_date, total, status)
values
  ('70000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'INV-2026-0184', '2026-11-14', '2026-12-14', 187500000, 'unpaid'),
  ('70000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'INV-2026-0161', '2026-10-28', '2026-11-28', 125000000, 'paid'),
  ('70000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'INV-2026-0148', '2026-11-20', '2026-12-20',  95000000, 'unpaid'),
  ('70000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', 'INV-2026-0170', '2026-10-05', '2026-11-05', 150000000, 'paid'),
  ('70000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000003', 'INV-2026-0192', '2026-12-10', '2027-01-10',  98000000, 'unpaid'),
  ('70000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000004', 'INV-2026-0188', '2026-12-05', '2027-01-05',  79000000, 'unpaid'),
  ('70000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000001', 'INV-2026-0120', '2026-06-10', '2026-07-10',  85000000, 'paid')
on conflict (id) do nothing;

-- 9. RINCIAN INVOICE (subtotal = qty x unit_price, total invoice = jumlah subtotal)
insert into public.invoice_items (id, invoice_id, description, qty, unit_price, subtotal)
values
  ('80000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', 'Implementasi esikatERP KABER',                   1, 187500000, 187500000),
  ('80000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000002', 'Layanan esikatERP',                              1, 125000000, 125000000),
  ('80000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000003', 'Integrasi Existing ERP',                         1,  95000000,  95000000),
  ('80000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000004', 'Implementasi SEZ / H2H INSW (Termin 1)',         1, 150000000, 150000000),
  ('80000000-0000-4000-8000-000000000005', '70000000-0000-4000-8000-000000000005', 'Implementasi SEZ / H2H INSW (Termin 2)',         1,  78000000,  78000000),
  ('80000000-0000-4000-8000-000000000006', '70000000-0000-4000-8000-000000000005', 'Training pengguna (per sesi)',                   2,  10000000,  20000000),
  ('80000000-0000-4000-8000-000000000007', '70000000-0000-4000-8000-000000000006', 'Uang muka implementasi Gudang Berikat',          1,  79000000,  79000000),
  ('80000000-0000-4000-8000-000000000008', '70000000-0000-4000-8000-000000000007', 'Modul Customs Reporting CEISA 4.0',              1,  85000000,  85000000)
on conflict (id) do nothing;

-- 10. CEK HASIL (angka yang diharapkan: 4, 5, 25, 3, 6, 4, 6, 7, 8)
select 'companies' as tabel, count(*) as jumlah from public.companies
union all select 'projects',      count(*) from public.projects
union all select 'project_phases', count(*) from public.project_phases
union all select 'approvals',     count(*) from public.approvals
union all select 'services',      count(*) from public.services
union all select 'contracts',     count(*) from public.contracts
union all select 'quotations',    count(*) from public.quotations
union all select 'invoices',      count(*) from public.invoices
union all select 'invoice_items', count(*) from public.invoice_items;
