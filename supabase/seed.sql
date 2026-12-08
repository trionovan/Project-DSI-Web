insert into public.companies (id, code, name)
values
  ('00000000-0000-4000-8000-000000000001', 'nusantara-tekstil', 'PT Nusantara Tekstil'),
  ('00000000-0000-4000-8000-000000000002', 'sinar-elektronik', 'PT Sinar Elektronik')
on conflict (code) do update
set name = excluded.name,
    is_active = true;
