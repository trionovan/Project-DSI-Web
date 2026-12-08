# Payment gateway: future integration

The current payment flow records invoice payment proof and staff verification. It does not charge a payment method, contact a bank, or guarantee that a transfer occurred.

## What a gateway integration will need

1. Select a provider and supported payment methods, settlement rules, fees, refund behavior, and reconciliation requirements.
2. Create a server-side Supabase Edge Function (or trusted backend endpoint) that uses a secret provider key stored only in server-side secrets. Never put gateway secret keys in frontend code or `VITE_` variables.
3. Have the server create a provider payment session/order from a validated invoice. Store the provider name and transaction/order ID in a dedicated payment-gateway record with the invoice ID, amount, and currency.
4. Return only the provider's client token/checkout URL to the browser. The browser may start checkout but must not be trusted to assert payment success.
5. Configure the provider to send signed webhooks to the server-side Edge Function. Verify the provider signature, event ID, amount, currency, invoice reference, and final settlement state on the server.
6. Make webhook processing idempotent: persist provider event IDs, ignore duplicates, handle out-of-order events, and reconcile uncertain outcomes with the provider API.
7. Update invoice/payment state only after the server verifies a successful settled event. Record failures, refunds, chargebacks, and reconciliation actions in an auditable transaction history.
8. Add provider sandbox/live test cases, webhook retry handling, alerting, secret rotation, and operational procedures before production rollout.

## Security constraints

- Never accept `paid` from a frontend request or browser redirect.
- Never expose provider secret keys or service-role credentials to the client.
- Treat provider redirect pages as informational only; the verified server-side webhook is authoritative.
- Keep RLS on invoices and payments. Restrict status transitions to trusted server-side RPC/function logic.
- Do not store full card numbers, CVVs, or other sensitive payment credentials in the application database.
