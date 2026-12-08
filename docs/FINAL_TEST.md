# Final integration test

## Preparation

1. Apply migrations 0001–0006 in numerical order. Run `supabase/seed_0004.sql` after migration 0004.
2. Provision pre-created Customer A, Customer B, admin, super-admin, Finance, and technical-support accounts, each in a separate browser profile.
3. Configure the private Storage buckets and Supabase Realtime as defined in the migrations.
4. Start the app (`npm run dev`) and record the date, app revision, test account roles, and Supabase project environment. Do not copy credentials into this report.

## Required manual scenarios

| # | Scenario | Steps and expected result | Result |
|---|---|---|---|
| 1 | Customer login | Log in with a pre-created customer account. The customer portal opens and account/company context is correct. | Not run |
| 2 | Consultation and replies | Customer submits a consultation. Admin sees it, replies, and customer replies. Both messages persist. | Not run |
| 3 | Session persistence | Log out/in on both accounts and refresh. Consultation history remains available. | Not run |
| 4 | Cross-customer isolation | Customer A attempts to read Customer B's project, invoice, payment, ticket, messages, and attachment by changing a URL/query ID or replaying a request. Reads fail or return no row; no private file can be signed/downloaded. | Not run |
| 5 | Project progress | Admin creates a project and changes a phase. The customer's company sees the project and recalculated progress after refresh. | Not run |
| 6 | Invoice and payment proof | Finance creates an invoice. Customer sees it, uploads an allowed proof, and invoice becomes `pending_verification`. Customer direct update/RPC attempts to mark it paid are denied. Finance verifies; payment becomes verified and invoice becomes paid. Repeat with rejection; payment becomes rejected and invoice returns to unpaid. | Not run |
| 7 | Support conversation | Customer creates a ticket with an attachment. Assigned support replies and changes status. Customer sees the reply/status and can reply; internal notes and their attachments remain hidden. Confirm message updates arrive through Realtime and notifications appear. | Not run |
| 8 | Staff assignment and profile access | Admin and super-admin are available alongside technical support in support and consultation assignment lists. Staff profile lookups return only `id`, `full_name`, and `role`; a customer cannot read another company's profile. | Not run |
| 9 | Ticket resolution and refresh | Attempt to save a resolution while status is open; it is rejected. Save with resolved or closed; detail badge, list badge, and status dropdown reflect the stored status after refresh. | Not run |
| 10 | Refresh persistence | Refresh both customer and staff portals after project, invoice/payment, and ticket changes. Data and status history remain correct. | Not run |

## Additional authorization checks

- An unassigned technical-support account cannot read a ticket; after admin assignment it can see the ticket and reply.
- A technical-support account cannot assign tickets to itself or another account.
- A customer cannot see another customer's payment proof, support attachment, or internal ticket note.
- A non-finance staff account cannot review payments. Finance/admin can review a submitted payment only once.
- Audit entries appear for profile/role updates, invoice status transitions, payment verification/rejection, project status changes, and consultation/ticket status changes. A customer cannot read `audit_logs`.
- File upload rejects unsupported MIME types and files larger than 10 MB. Buckets are private and signed download URLs expire.

## Reporting actual results

For each run, replace **Not run** with **Pass**, **Fail**, or **Blocked**, and include a short observation without personal data, credentials, or signed URLs. If blocked, record the missing setup or permission.

The code change was not tested against a live Supabase project during implementation. SQL migrations, RLS behavior, Storage policies, Realtime delivery, account provisioning, and the multi-account scenarios must be run manually in the configured project before deployment.
