# esikatERP Public Website & DSI-IBP

React + Vite app for the esikatERP public website and authenticated customer/staff portal entry.

## Run locally

```sh
npm install
npm run dev
```

Configure Supabase by copying `.env.example` to `.env` and filling in the project URL and anon/publishable key:

```powershell
Copy-Item .env.example .env
```

On macOS/Linux, use `cp .env.example .env`. The service-role key and seed-account credentials are only used by the local provisioning script. Never expose them with a `VITE_` prefix or commit `.env`.

Public website routes:

- `/` — Home
- `/product` — Product modules and packages
- `/news` — News and insights
- `/news/:slug` — Article detail
- `/login` — Email/password sign-in (accounts are provisioned by an administrator)
- `/reset-password` — Request or complete password recovery
- `/portal/customer` — Customer-only account portal
- `/portal/dashboard` — Staff account portal
- `/portal/executive` — Executive-only account portal

The public header links between pages without a full reload. Portal routes require an active Supabase account and the matching role.

## Supabase core

Apply `supabase/migrations/202612080001_core_auth.sql`, then `supabase/seed.sql` in the Supabase SQL Editor. After the core migration is already applied, apply the new `supabase/migrations/202612080002_consultation_messaging.sql` migration for customer consultations, private messaging, notifications, and attachments. Fill the seed account settings in the uncommitted `.env` and run `npm run seed:users` to provision the initial accounts.

See [docs/SETUP.md](./docs/SETUP.md) for the full setup and verification guide. [docs/FEATURE_MAP.md](./docs/FEATURE_MAP.md) records the current audit and deferred business modules.

The current implementation covers Auth, profiles, companies, role-based portal access, audit logging, customer consultation requests, and customer/staff messaging. CRM leads, proposals, invoices, projects, tickets, and reporting still need database-backed services and are intentionally deferred. Public product/news copy remains static.

Use [docs/TEST_MESSAGING.md](./docs/TEST_MESSAGING.md) for the manual two-browser messaging and cross-company isolation procedure.

## Validation

```sh
npm run lint
npm run build
```
