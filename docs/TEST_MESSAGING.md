# Consultation and messaging manual test

## Preparation

1. Apply `supabase/migrations/202612080002_consultation_messaging.sql` after the core-auth migration.
2. Confirm the private `attachments` bucket exists and the `messages`, `notifications`, `conversations`, and `consultation_requests` tables are in the `supabase_realtime` publication.
3. Use three active accounts: customer A and customer B in different companies, plus an admin or super-admin account. Configure Supabase Auth and email settings if testing recovery or invitation flows.
4. Open two separate browser profiles (or isolated browsers). Sign in as customer A in browser one and as an admin in browser two. Keep customer B credentials for the isolation check.

## Request, assignment, replies, and persistence

1. In browser one, open **Konsultasi**, create a request with a subject, category, description, and optional preferred schedule. Confirm it appears in the customer conversation list with its first message.
2. In browser two, confirm the bell receives a consultation notification and the dashboard's consultation action count increases. Open **Konsultasi** and confirm the request includes the company and requester details.
3. Assign the request to an active DSI staff account. Confirm the assigned staff can access the thread and an unrelated non-admin staff account cannot.
4. As admin or assigned staff, reply and change the request status through `in_progress`, `waiting_customer`, `resolved`, and `closed`. Confirm the customer receives a notification, sees each reply, and can send a response.
5. Open and leave the conversation to verify unread counts and `last_read_at` update. Reload both browsers and sign out/in; confirm message history and status persist.
6. Submit a second consultation and ensure the new request appears in the inbox without manually refreshing while the inbox is open.

## Attachments

1. Send a PDF, JPG, or PNG smaller than 10 MB in each direction. Confirm the other participant can download it using the signed link.
2. Try a disallowed file type and a file larger than 10 MB. The UI and Storage bucket must reject the upload.
3. Confirm the `attachments` bucket is private and direct object access without a valid signed URL is denied.

## Data-isolation test

1. Copy a conversation UUID and a storage object path belonging to customer A.
2. Sign in as customer B in browser one. Attempt to query customer A's conversation, request, messages, attachment metadata, notifications, and Storage object by those IDs/paths using the Supabase client or REST API.
3. Confirm customer B receives no rows and cannot create a message, join the conversation, or obtain a signed URL for the attachment.
4. Repeat with an unassigned non-admin staff account. It must not read or send messages in the thread. Assigned staff and administrators should retain only their documented access.

## Record results

Record browser roles, test date, request/conversation IDs, and pass/fail for each step. Do not copy passwords, API keys, or signed attachment URLs into this document.
