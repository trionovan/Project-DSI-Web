# Business dashboard manual test

## Preparation

1. Apply `supabase/migrations/202612080004_business_data.sql`, then `supabase/seed_0004.sql` in the Supabase SQL Editor, in that order.
2. Provision and verify the admin, May Lin (customer for PT Nusantara Tekstil), and Budi (customer for PT Sinar Elektronik) accounts.
3. Start the app with `npm run dev`. Use separate browser profiles so each account has an independent session.
4. If testing seed values, confirm May Lin's initial active project progress is 68%, and her invoice list includes `INV-2026-0184` (Rp 187.500.000, due 14 Des 2026) and `INV-2026-0161` (Rp 125.000.000, paid).

## Admin and May Lin workflow

1. Sign in as an admin and open **Proyek**. Create a project for **PT Nusantara Tekstil** with a name, dates, and optional project manager.
2. Sign in as May Lin and open **Proyek**. Refresh the page; verify the new project appears with its five default phases. Verify Budi's company data is not listed.
3. As the admin, open the seeded **Implementasi esikatERP KABER** project using **Kelola**. Set the **UAT** phase to **Selesai**, then save.
4. As May Lin, refresh **Beranda** or **Proyek**. Verify the phase tracker updates and progress changes from 68% to 80%.
5. As May Lin, open **Beranda** and approve **Hasil UAT · Modul Warehouse**.
6. As the admin, open **Proyek** and inspect **Riwayat approval proyek**. Verify that approval is marked **Disetujui** and has a decision timestamp. The dashboard's pending-approval count should decrease.

## Company and invoice isolation

1. Sign in as Budi. Confirm **Proyek** shows the Sinar Elektronik project and **Finance** includes `INV-2026-0148`.
2. Confirm Budi's **Beranda**, **Layanan**, **Kontrak**, **Billing**, and **Proyek** do not show May Lin's project, contract, services, approval, or invoices.
3. Confirm Budi cannot create or edit business records from customer pages.
4. The current app does not have project- or invoice-ID detail routes; its URLs select portal sections only. Therefore, changing a project/invoice ID in the URL is not currently a supported navigation path. Verify that the customer-facing list/details remain company-scoped; the underlying RLS policies also apply to direct table queries by that authenticated customer.

## List interactions and project/invoice operations

1. On staff **CRM**, use global search, active/inactive status filter, sort order, pagination, and **Lihat** to inspect company service/project/invoice summaries.
2. On **Proposal**, search and filter the seeded quotations by status, change sort order, and page through results when enough rows exist.
3. On **Finance**, search/filter/sort invoices and open **Rincian** to inspect item rows.
4. As finance or admin, create an invoice with at least one line item. Confirm the total and item rows appear after save and page refresh.
5. As an admin or project manager assigned to a project, edit its name/status/target date and phase statuses; add or update an internal task and assign/remove a project member. Confirm data persists after refresh.
6. Verify a customer cannot access project tasks: no task list is rendered in the customer portal, and the customer role has no `project_tasks` read policy.

## Rerun and database checks

1. Re-run `supabase/seed_0004.sql`. Confirm it does not reset changed phase statuses, project progress, or approval decisions.
2. Confirm RLS is enabled on all tables created by migration 0004.
3. Confirm a customer can only select rows belonging to its own company and cannot select rows from `project_tasks`.
4. Confirm a project manager can update only projects they manage, while finance/admin can create invoices and invoice items.

Live RLS, SQL, and multi-account behavior must be tested against the configured Supabase project; local lint/build checks do not substitute for these checks.
