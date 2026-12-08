# Feature audit

Audit scope: existing React/Vite app before Supabase integration. Core accounts plus customer consultations and secure customer/staff messaging are connected; other business-data modules remain out of scope.

| Feature | Page/Component | Current status | Needed table(s) | Needed operation | Allowed roles |
|---|---|---|---|---|---|
| Public home, products, news, and article detail | `PublicWebsite`, `NewsCard`, `NewsPreview` in `src/App.jsx` | Static marketing content; no database required for this phase | None (future CMS tables only if content editing is needed) | Read static content; public routes | Public |
| Public demo request | Public call-to-action buttons | Not connected; button reports that consultation integration is pending | Future public leads/consultations | Create public prospect request (future phase) | Public |
| Email/password sign-in and persistent session | `LoginPage`, `AuthProvider` | Supabase Auth client integration implemented; requires project credentials and provisioned account to test end-to-end | Supabase `auth.users`, `profiles` | Sign in, restore session, sign out | All provisioned users |
| Password reset | `ResetPasswordPage`, `AuthProvider` | Reset-email request and password update flow implemented; requires configured SMTP/redirect settings to test end-to-end | Supabase Auth, `profiles` | Send recovery email, update password | All provisioned users |
| Profile and company context | `AuthProvider`, `PortalDashboard` | Real Supabase reads implemented with loading/error handling | `profiles`, `companies` | Read current profile and associated company | User reads own profile/company; staff can read staff-visible records |
| Customer portal entry | `ProtectedPortal`, `PortalDashboard` | Role-protected portal; consultation requests and messages use Supabase, while other business modules remain temporary in-memory demo content | `profiles`, `companies`, `consultation_requests`, `conversations`, `messages`; future service tables | Read own account/company; create requests and exchange messages in own-company threads | `customer` |
| Staff dashboard entry | `ProtectedPortal`, `PortalDashboard` | Role-protected workspace; consultation inbox and messaging use Supabase; CRM, finance, projects, support, and reports are not yet integrated | `profiles`, `companies`, consultation/messaging tables; future business tables | Read assigned/participating threads; admin can view all and assign staff | `sales`, `consultant`, `project_manager`, `finance`, `technical_support`, `hr`, `admin`, `super_admin` |
| Customer consultation requests | `ConsultationCenter` in `src/components/ConsultationCenter.jsx` | Implemented using an atomic Supabase RPC; creates request, conversation, customer + assigned DSI participants, initial message, and admin notification | `consultation_requests`, `conversations`, `conversation_participants`, `messages`, `notifications` | Submit a request with category, details, and optional preferred schedule | `customer` |
| Customer/admin messages and assignment | `ConsultationCenter`, `messagingService` | Implemented with persisted history, role-controlled assignment/status, unread tracking, notifications, and Supabase Realtime subscriptions | `conversations`, `conversation_participants`, `messages`, `notifications`, `profiles` | Reply in a joined thread; update last-read marker; assign to active DSI staff; update consultation status | Customer in own company; assigned staff; `admin`, `super_admin` |
| Private message attachments | `ConsultationCenter`, `messagingService` | Implemented for PDF/JPG/PNG up to 10 MB with private Storage bucket and short-lived signed download links | `message_attachments`, private `attachments` Storage bucket | Upload/download only when allowed by conversation access | Conversation participants and administrators |
| Executive dashboard entry | `ProtectedPortal`, `PortalDashboard` | Restricted to executive role; business reporting is out of scope | `profiles`, `companies`; future reporting tables | Read account/company; future aggregate reports | `executive` |
| Company/profile administration | SQL policies in `supabase/migrations/202612080001_core_auth.sql` | Core schema, triggers, and RLS implemented | `companies`, `profiles` | Admin CRUD; users read own profile and update basic profile fields; protected role/company/status fields | Staff read companies; users read own profile; `admin`, `super_admin` manage |
| Audit history | SQL trigger in `supabase/migrations/202612080001_core_auth.sql` | Automatic company/profile change audit implemented; no UI yet | `audit_logs` | Triggered insert; admin read | `admin`, `super_admin` read |
| Account provisioning | `scripts/create-users.js` | Local service-role script implemented; has not been run against a Supabase project | Auth users, `profiles`, `companies` | Idempotently create seed accounts and upsert profiles | Local operator with service-role credential |

## Remaining demo data audit

- Consultation and messaging pages do not use mock records or `localStorage`. Other dashboard areas still use temporary in-memory sample records and reset on refresh; they are not persisted.
- Remaining static content constants in `src/App.jsx`: `publicModules`, `publicProducts`, and `newsArticles`. These are public marketing copy, not account or transactional data.
- No production role-switcher, demo accounts, or hardcoded customer/staff identity remains in the active app routes.
- Leads, proposals, invoices, projects, tickets, and their CRUD operations are not backed by a database in this session. Public demo requests are also not connected to the authenticated consultation flow.

## Database validation

The new consultation/messaging migration is `supabase/migrations/202612080002_consultation_messaging.sql`; apply it after the already-applied core-auth migration. Live SQL/RLS/Realtime/Storage validation requires the configured Supabase project. Follow `docs/TEST_MESSAGING.md` for the two-browser customer/admin and second-customer isolation checks.
