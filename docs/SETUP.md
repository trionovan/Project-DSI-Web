# Supabase setup

The app connects Supabase Auth, the core `companies`, `profiles`, and `audit_logs` schema, customer consultations/private messaging, and customer/admin business dashboards for companies, quotations, invoices, services, contracts, and projects. Support tickets and standalone leads remain outside the business-data migration.

## 1. Create a Supabase project

1. Sign in at [Supabase](https://supabase.com/) and create a new project for DSI.
2. Save the database password in a password manager. It is not needed in the frontend `.env`.
3. Wait until the project status is ready.

## 2. Configure local environment

1. From the repository root, copy the example:

   ```powershell
   Copy-Item .env.example .env
   ```

   macOS/Linux: `cp .env.example .env`.
2. In the Supabase dashboard, open **Project Settings → API** (or **Project Settings → API Keys**).
3. Copy the project URL into `VITE_SUPABASE_URL`.
4. Copy the **anon / publishable** key into `VITE_SUPABASE_ANON_KEY`. Use the legacy JWT anon key or the `sb_publishable_...` key; this key is designed for browser use and access is controlled by RLS.
5. Keep `SUPABASE_SERVICE_ROLE_KEY` and all seed-account passwords private in `.env`. Never rename them with a `VITE_` prefix, paste them into frontend code, or commit `.env`. `.env` is ignored by Git.
6. Fill the required seed account email, name, and strong password values. Each account needs its own email address. Optional `SEED_SUPPORT_*`, `SEED_FINANCE_*`, and `SEED_PM_*` accounts are skipped when all three fields are empty; if you use one, fill in its email, password, and name.
7. Restart the Vite server after editing `.env`.

## 3. Apply the migration

1. In Supabase, open **SQL Editor → New query**.
2. Copy the complete contents of `supabase/migrations/202612080001_core_auth.sql` into the editor and run it.
3. Confirm that `public.companies`, `public.profiles`, `public.audit_logs`, the `app_role` enum, functions, triggers, and RLS policies were created.

The migration creates these roles: `customer`, `sales`, `consultant`, `project_manager`, `finance`, `technical_support`, `hr`, `executive`, `admin`, and `super_admin`. All non-customer roles are treated as staff by `is_staff()`. Only the executive role is routed to the executive dashboard; other staff roles go to the staff dashboard.

## 4. Seed the two companies

1. Open a new query in the SQL Editor.
2. Run the contents of `supabase/seed.sql`.
3. Confirm the companies `PT Nusantara Tekstil` and `PT Sinar Elektronik` appear in `public.companies`.

## 5. Disable public registration

1. Open **Authentication → Sign In / Providers** (the exact menu label can vary with Supabase dashboard updates).
2. Turn off **Allow new users to sign up** / **Enable signups**.
3. Save the setting. User accounts must be provisioned by an administrator; the application contains no public sign-up form.

## 6. Configure password recovery

1. Open **Authentication → URL Configuration**.
2. Set **Site URL** to `http://localhost:5173` for local development.
3. Add `http://localhost:5173/reset-password` to **Redirect URLs**.
4. For deployment, add the production origin and its `/reset-password` URL. Do not use a wildcard URL in production.
5. Configure Supabase email/SMTP delivery if the project does not already have a working mail provider. Recovery links cannot be verified until email delivery is enabled.

## 7. Provision initial accounts

The provisioning script uses the service-role key locally and is never imported by the frontend.

1. Ensure the migration and company seed are applied.
2. Set `SUPABASE_SERVICE_ROLE_KEY` in the uncommitted local `.env`. In the dashboard, locate the server-side service-role/secret key under **Project Settings → API Keys**. Do not expose it in browser code.
3. Check the four required account emails and strong passwords in `.env`:
   - first customer linked to `PT Nusantara Tekstil`
   - second customer linked to `PT Sinar Elektronik`
   - DSI administrator
   - DSI super administrator
   - optionally, technical support, finance, and project manager accounts
4. Run:

   ```sh
   npm run seed:users
   ```

   Node.js 20.6 or later is required for `--env-file`.
5. Confirm the output lists the provisioned roles, then inspect `public.profiles` in Supabase. The script does not reset an existing user's password; update that account through Supabase Admin or the password-reset flow if needed.

## 8. Test sign-in and role routing

1. Start the app with `npm run dev`.
2. Open `http://localhost:5173/login`.
3. Sign in using a provisioned account:
   - customer → `/portal/customer/beranda`
   - executive → `/portal/executive/dashboard`
   - other staff roles → `/portal/dashboard`
4. Open sidebar pages and refresh. Each page has its own URL; the current portal page and selected consultation should remain selected.
5. Use **Keluar** and verify that the portal returns to login.
6. Use **Lupa kata sandi?**, check the account email, follow the recovery link, and set a new password.
7. For isolation checks, sign in as each customer and verify the profile can read only its own company.
8. Test an inactive profile by setting `profiles.is_active = false` in Supabase while signed out, then sign in. The app should end that session and deny portal access.

## 9. Apply the consultation and messaging migration

The core-auth migration in this project has already been applied. Do not edit or re-run it to add messaging.

1. In Supabase SQL Editor, open a new query.
2. Run the complete new file `supabase/migrations/202612080002_consultation_messaging.sql`.
3. Confirm the `consultation_requests`, `conversations`, `conversation_participants`, `messages`, `message_attachments`, and `notifications` tables and their RLS policies exist.
4. Confirm the private `attachments` Storage bucket has a 10 MB limit and accepts only PDF, JPG, and PNG.
5. Confirm `messages`, `notifications`, `conversations`, and `consultation_requests` appear in the `supabase_realtime` publication.
6. Follow [TEST_MESSAGING.md](./TEST_MESSAGING.md) to test customer requests, staff assignment, replies, attachments, persistence, unread markers, and cross-company isolation in two browsers.

## 10. Apply the messaging fixes

The fix migration is safe to re-run and does not modify either earlier migration.

1. In Supabase SQL Editor, open a new query.
2. Run the complete file `supabase/migrations/202612080003_fix_messaging.sql`.
3. Retest a PDF/JPG/PNG upload as an administrator, assigned staff member, and customer. Confirm a customer from another company is denied.
4. Confirm notification links open the consultation and selected conversation, and that "Tandai semua dibaca" updates the unread badge.

## 11. Apply business dashboard data

The core-auth, consultation, and messaging migrations are already numbered 0001–0003. Do not edit or re-run those applied migrations for this feature.

1. In Supabase SQL Editor, open a new query.
2. Run the complete file `supabase/migrations/202612080004_business_data.sql`.
3. Confirm the business tables, functions, triggers, and RLS policies were created. In particular, customer accounts must not have access to `project_tasks`.
4. Open another SQL Editor query and run the complete file `supabase/seed_0004.sql`. It is safe to re-run and skips existing seed rows so it does not overwrite project progress or approval decisions.
5. Confirm the seed created a project, five phases, services, contracts, quotations, approvals, and invoices for both `PT Nusantara Tekstil` and `PT Sinar Elektronik`.
6. Follow [TEST_DASHBOARD.md](./TEST_DASHBOARD.md) using the provisioned admin, May Lin (Nusantara Tekstil), and Budi (Sinar Elektronik) accounts.

**Exact SQL Editor order for this session:** run `202612080004_business_data.sql` first, then `seed_0004.sql`. Migration 0004 depends on the existing core-auth role helpers and company records; the seed depends on migration 0004.

## 12. Apply finance, support, and audit integration

1. In Supabase SQL Editor, run the complete new file `supabase/migrations/202612080005_finance_support_audit.sql` after migrations 0001–0004 have been applied. Do not edit the earlier migrations.
2. Confirm `payments`, `support_tickets`, `ticket_messages`, and `ticket_attachments` exist with RLS enabled.
3. Confirm the private `payment-proofs` and `ticket-attachments` buckets have a 10 MB limit and allow only PDF, JPG, and PNG.
4. Confirm customers can select only their company invoices, submit payment proof, and cannot directly update invoice rows. Confirm `finance` can verify/reject payments.
5. Confirm technical support sees only assigned tickets, and customer queries for ticket messages never return internal notes.
6. Follow [FINAL_TEST.md](./FINAL_TEST.md). Payment proof submission and ticket replies notify relevant users in the app notification bell.

## 13. Apply staff assignment and profile access fixes

The migration is safe to re-run and leaves migrations 0001–0005 unchanged.

1. In Supabase SQL Editor, run `supabase/migrations/202612080006_staff_assignment_profile_rls.sql` after migrations 0001–0005.
2. Confirm active technical-support, admin, and super-admin accounts appear in both assignment dropdowns.
3. Confirm profile directory queries expose only `id`, `full_name`, and `role`; customers cannot read profiles from other companies.
4. Confirm ticket resolutions can be saved only when the status is resolved or closed, and that status updates refresh the ticket list and detail.

## Current limitations

- Live authentication, SQL execution, SMTP delivery, RLS behavior, account provisioning, consultations/messaging, business data, payment storage, support tickets, audit triggers, and refresh-session checks must be verified against the connected Supabase project.
- Customer/admin business dashboards, payment proofs, and support tickets use Supabase after applying migrations 0004–0006 and the optional seed. Payment gateway processing is not implemented.
- The service-role script should only be run by an administrator on a trusted local machine with `.env` excluded from version control.
