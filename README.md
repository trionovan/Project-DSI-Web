# esikatERP Public Website & DSI-IBP Demo

React + Vite prototype for the esikatERP public website and the related customer and employee portal demonstrations.

## Run locally

```sh
npm install
npm run dev
```

`.env.example` is an optional starter template. Copy it to `.env` if you want a local environment file:

```powershell
Copy-Item .env.example .env
```

On macOS/Linux, use `cp .env.example .env`. The current demo does not read environment variables yet.

Public website routes:

- `/` — Home
- `/product` — Product modules and packages
- `/news` — News and insights
- `/news/:slug` — Article detail

The public header links between pages without a full reload. Customer and employee portal demos can be opened from the Login menu.

## Demo functionality

Public consultation requests create leads. The demo portals also support lead status updates, proposal approvals, invoice creation and verification, support tickets, and project progress updates. Demo records are stored in the current browser's `localStorage`; use **Admin → Reset data demo** to restore the seed records.

This is a front-end demonstration, not a production system. It does not include server-side persistence, real user authentication, actual document uploads, payment processing, or external integrations.

## Validation

```sh
npm run lint
npm run build
```
