# F17. Payments with SePay

Collects money for [F16](16-billing-platform.md) invoices. Status: built and covered by tests with signed sample webhooks; not yet verified against a live SePay account.

## Approach

The customer pays by bank transfer using a VietQR code that carries the invoice's payment code. SePay watches the receiving bank account and calls a webhook when money arrives. Funds go straight to the Ktask bank account; no card data is handled.

Not chosen: the SePay Payment Gateway (hosted checkout at `pay.sepay.vn`, cards and QR, IPN callback). It needs a merchant account and can be added later as a second `PaymentProvider` adapter.

Limits of this approach: VND only; no automatic recurring charge; no refunds through the integration (refunds are manual bank transfers).

## Setup at SePay

1. Create an account at my.sepay.vn and link the receiving bank account.
2. Company settings, payment code structure: prefix `KT`, suffix 8 characters, digits and letters.
3. Create a webhook: URL `https://<host>/api/webhooks/sepay`, incoming transactions only, content type JSON, authentication HMAC-SHA256.
4. Create an API token for reconciliation.

SePay test mode simulates transactions without real money. It needs a public URL; use a tunnel or the SePay CLI for a local API.

## Configuration

| Variable | Meaning |
|----------|---------|
| `SEPAY_ENABLED` | off hides checkout; admins can still grant plans |
| `SEPAY_BANK_ACCOUNT`, `SEPAY_BANK_NAME`, `SEPAY_ACCOUNT_HOLDER` | receiving account shown to customers |
| `SEPAY_WEBHOOK_SECRET` | HMAC key |
| `SEPAY_API_TOKEN` | reconciliation |

When enabled, startup fails if any of these is missing. Secrets stay in `api/.env` or the secret store, never in git.

## Data

| Collection | Fields | Indexes |
|-----------|--------|---------|
| `payment_transactions` (global) | provider (`sepay`), provider_transaction_id, source (`Webhook` `Reconcile` `Manual`), bank_name, account_number, direction, amount, content, payment_code, reference_code, transaction_at, status, invoice_id, workspace_id, raw_payload | uq (provider, source, provider_transaction_id); uq (account_number, reference_code, amount) when reference_code is not empty |

Status: `Received` (stored, not yet applied), `Matched`, `Partial`, `Overpaid`, `Late`, `Unmatched`, `Ignored`.

The webhook `id` is an integer while the API `id` is a UUID, so the two sources cannot be deduplicated by id. The second index covers that; a transaction without a reference code is protected by the invoice status check alone and is reviewed by an admin if it arrives twice.

## Port

```ts
interface PaymentProvider {
  paymentInstructions(invoice): { qrImageUrl, bankName, accountNumber, accountHolder, amount, code };
  verifyWebhook(rawBody: Buffer, headers): IncomingPayment;
  listTransactions(from: Date, to: Date): Promise<IncomingPayment[]>;
}
```

Use cases know only this port. SePay field names stay inside `infrastructure/sepay/`.

## Payment code and QR

- Code: `KT` + 8 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no look-alikes), random, unique per invoice.
- QR image: `https://vietqr.app/img?acc={account}&bank={bank}&amount={amount}&des={code}`.

## Webhook

`POST /api/webhooks/sepay`

Route requirements: public (no session), no workspace header, exempt from the user rate limit (apply its own), allowed through CSRF protection (verify with a test), raw body available (`rawBody: true`).

Headers: `X-SePay-Signature: sha256=<hex>` and `X-SePay-Timestamp: <unix seconds>`. The signature is HMAC-SHA256 of `{timestamp}.{raw body}`. Compare in constant time and reject timestamps more than 5 minutes off. Optionally allow only SePay's published IP addresses.

Body fields used: `id`, `gateway`, `transactionDate` (Vietnam time, `YYYY-MM-DD HH:mm:ss`), `accountNumber`, `code` (may be null), `content`, `transferType`, `transferAmount`, `referenceCode`.

SePay counts a delivery as successful only for HTTP 200 or 201 with body exactly `{"success": true}` within 30 seconds. Otherwise it retries up to 7 times over about 33 minutes, and an admin can replay it.

| Case | Response |
|------|----------|
| Bad signature, stale timestamp | 401, nothing stored |
| Body does not match the schema | 400 |
| Stored and applied, duplicate, or nothing to do | 200 `{"success": true}` |
| Database or internal failure | 500, so SePay retries |

## Applying a payment

1. Insert the transaction as `Received`. On a duplicate: if the stored row is still `Received`, continue with it; otherwise answer success.
2. `Ignored` if `transferType` is not `in` or `accountNumber` is not ours.
3. Take `code`; if null, search `content` for `KT[A-Z0-9]{8}`, ignoring case. No invoice: `Unmatched`.
4. Invoice not `Open`: `Late` (expired or void) or `Overpaid` (already paid), for admin review.
5. In one database transaction: add the amount to `amount_paid`; if it reaches `amount`, move the invoice from `Open` to `Paid` with a conditional update, apply the subscription change (F16), write the subscription event and queue the email; set the transaction status.
6. Less than due: `Partial`, the invoice stays open and the customer is shown the remainder. More than due: invoice paid, transaction `Overpaid`.

Reconciliation and the webhook run this same use case.

## Reconciliation

Every 15 minutes call `GET https://userapi.sepay.vn/v2/transactions` (bearer token) for the last 24 hours, paging with `per_page=100`, at most 3 requests per second. Apply anything not stored. It also retries rows left in `Received`. API fields differ from webhook fields (`account_number`, `amount_in`, `reference_number`, `transaction_content`).

## Platform administration

`/platform/payments`: transactions filtered by status. A platform admin can attach an `Unmatched` or `Late` payment to an invoice, or mark it ignored; a reason is required and recorded.

| Method and path | Purpose |
|-----------------|---------|
| `GET /api/platform/payments?status&from&to` | list |
| `POST /api/platform/payments/:id/assign` | {invoiceId, reason} |
| `POST /api/platform/payments/:id/ignore` | {reason} |

## Checkout screen

QR image, bank, account number, holder, exact amount and code, each with a copy button; countdown to expiry; "do not edit the transfer note". Poll the invoice every 5 seconds while the page is visible, stop on `Paid`, `Expired` or `Void`. States: waiting, partially paid (remaining amount), paid, expired (offer a new invoice). The page never marks anything paid by itself.

## Security

- Trust only a verified signature or our own authenticated API call, never the browser.
- Never log the secret, the token or full account holder details.
- Keep `raw_payload` for audit; show it to platform admins only.
- Alert when unmatched payments or webhook signature failures appear.

## Tests

Valid, invalid and stale signatures; replayed webhook; crash between insert and apply, then retry; webhook and reconciliation for the same transfer; partial, exact and over payment; late payment; missing `code`; two concurrent deliveries pay an invoice once.

## To confirm before building

- Whether SePay signs retries and replays with a fresh timestamp (check in test mode). If not, relax the 5-minute window and rely on deduplication.
- Final VND prices, and whether VAT e-invoices are required.
- Refund policy.

## References

- [Webhook payload and responses](https://developer.sepay.vn/en/sepay-webhooks/tich-hop-webhook)
- [Webhook authentication](https://developer.sepay.vn/en/sepay-webhooks/xac-thuc)
- [Reconciliation](https://developer.sepay.vn/en/sepay-webhooks/doi-soat-giao-dich)
- [Payment code structure](https://developer.sepay.vn/en/sepay-webhooks/cau-hinh-ma-thanh-toan)
- [Payment Gateway](https://developer.sepay.vn/en/cong-thanh-toan/gioi-thieu)
