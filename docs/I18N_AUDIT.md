# I18N Audit

## Scope and mechanism

- The public site, authentication pages, customer portal, and admin/employee workspace use the shared `I18nProvider` and `t('key')` helper in [src/i18n.jsx](../src/i18n.jsx).
- English is the fallback language. ID and CN dictionaries are complete for application-owned strings.
- The selected language is stored in `localStorage` under `public-site-language` and is read synchronously before the first render.
- The provider updates `<html lang>` and `document.title`.
- Locale-aware formatting uses `Intl.DateTimeFormat`, `Intl.NumberFormat`, and `Intl.RelativeTimeFormat` with `id-ID`, `en-US`, and `zh-CN`.
- Currency remains IDR.

## Already translated application-owned strings

| Area | Coverage |
| --- | --- |
| Public navigation and header | Navigation, sign-in, demo CTA, language switcher, menu aria-labels |
| Public home | Hero, dashboard preview, feature cards, implementation steps, compliance strip, pillars, CTA, footer |
| Product page | Module names/descriptions, product titles/descriptions/features, CTA |
| News pages | News hero, filters, search, article cards, article body, metadata labels, empty/not-found states |
| Authentication | Login/reset titles, labels, placeholders, validation, loading, notices, errors |
| Customer portal | Sidebar/header, dashboard KPIs, project/invoice summary, quick actions, activity, table controls and headers |
| Admin/employee workspace | Sidebar/header, dashboard KPIs, charts, actions, tables, filters, pagination, reports/admin settings |
| Consultation center | Inbox, form, status/assignee controls, messages, attachment controls, loading/empty/error/notices |
| Support center | Ticket list/detail, create form, status/priority/assignee controls, resolution, composer, notices/errors |
| Dialogs | Project/invoice creation and management, payment proof, validation, buttons, aria-labels |
| Status and enum values | Project, invoice, support ticket, consultation, priority, approval, task, and payment status labels |
| Notification titles | Database notification titles are passed through `t()` using the stored title as the key |

## Hardcoded English that is intentionally not translated

The following are proper nouns, regulatory terms, technical acronyms, or non-translatable identifiers:

- `esikatERP`, `DSI`, `PT Duta Solusi Informatika`
- `CEISA`, `CEISA 4.0`, `INSW`, `H2H`
- `KABER`, `SEZ`, `GB`, `KEK`, `KITE`
- `PPIC`, `UAT`, `ERP`, `IT Inventory`, `CRM`, `SLA`, `PDF`, `JPG`, `PNG`, `Supabase`
- Technical enum codes remain in data and are translated only at the presentation boundary.

The code intentionally leaves English source strings as the fallback for the English language. This is not a remaining untranslated UI state; it is the English source dictionary.

## Database-origin strings

The frontend does not invent translations for free-form database content. These values are displayed as stored:

- Company, project, contract, quotation, invoice, service, and task names
- Project descriptions, approval titles/descriptions, invoice item descriptions
- Consultation subjects/descriptions/categories, ticket subjects/descriptions/categories, message bodies
- Notification bodies and attachment file names
- Assignee/customer names and role values
- Arbitrary Supabase/RPC/SQL error messages

The following database enum values are translated in the frontend:

- Project status: `active`, `on_hold`, `completed`, `cancelled`
- Invoice/payment status: `unpaid`, `pending_verification`, `submitted`, `verified`, `paid`, `overdue`, `cancelled`
- Consultation/ticket status: `new`, `open`, `in_progress`, `waiting_customer`, `resolved`, `closed`
- Ticket priority: `low`, `normal`, `high`, `urgent`
- Approval/task status: `pending`, `approved`, `rejected`, `blocked`
- Project phase names: `Discovery`, `Design`, `Development`, `UAT`, `Go Live`

## Remaining untranslated/runtime strings

No application-owned hardcoded UI string remains in the audited public, portal, or workspace surfaces.

The following are intentionally reported rather than silently left in English:

1. Supabase/Auth/RPC/SQL errors are returned by the backend and may be English. The frontend translates known app-owned fallback messages, but cannot safely translate arbitrary backend exception text.
2. Free-form database text (names, descriptions, subjects, message bodies, notification bodies) is not machine-translated because it can contain customer-specific terminology or user-authored text.
3. The English language uses source strings as its fallback dictionary.

## Chinese terms requiring native-speaker review

The CN dictionary is complete, but the following customs/regulatory terms should be reviewed by a native Indonesian/Chinese customs specialist:

- `KABER` / 保税区
- `KITE` / 保税区 terminology
- `KEK` / 经济特区
- `CEISA 4.0`
- `INSW`
- `H2H` / 主机对主机
- `Bonded Warehouse` / 保税仓库
- `Customs Document` / 海关文件
- `Customs Reports` / 海关报表

## Verification

- `npm run build` passes.
- Public routes were checked at 390px and 1440px with no horizontal overflow.
- ID/CN switch persistence, `<html lang>`, and `document.title` were checked in the browser.
- Portal and admin switchers use the same provider and localStorage key as the public site.
