# F16. Subscriptions and Platform Administration

Module `billing`. Owns plans, subscriptions, invoices, entitlements and usage. Money collection is [F17](17-payments-sepay.md).

Status: built. The `billing` module provides the `Entitlements` port. Plan prices below are placeholders until confirmed.

## Concepts

| Term | Meaning |
|------|---------|
| Plan | A priced set of limits and features. |
| Subscription | One per workspace: which plan, how many seats, until when. |
| Invoice | A request to pay for a period or a change. Only a paid invoice (or a platform admin) extends a paid plan. |
| Entitlements | What a workspace may do now: plan limits + per-seat limits x seats + overrides. |

## Data

Amounts are whole VND stored as integers. Collections are named as in [02-database](../02-database.md).

| Collection | Fields | Indexes |
|-----------|--------|---------|
| `plans` (global) | code, name, family (`Free` `Team` `Business` `Enterprise`), pricing_model (`Free` `PerSeat` `Custom`), seat_price_monthly, seat_price_yearly, currency (`VND`), min_seats, is_public, is_archived, sort_order, entitlements {limits, per_seat, features}, version | uq code |
| `subscriptions` | workspace_id, plan_id, status, interval (`None` `Month` `Year`), seats, trial_ends_at, current_period_start, current_period_end, grace_ends_at, cancel_at_period_end, pending_change {plan_id, seats, interval}, entitlement_overrides, provider (`None` `Manual` `SePay`), notes, version | uq workspace_id; (status, current_period_end) |
| `invoices` | workspace_id, number, payment_code, kind (`New` `Renewal` `Upgrade` `SeatAdd`), plan_id, plan_snapshot, interval, seats, period_start, period_end, amount, amount_paid, status (`Open` `Paid` `Expired` `Void`), expires_at, paid_at, created_by, version | uq number; uq payment_code; (workspace_id, status) |
| `subscription_events` | workspace_id, type, actor_id (null for the system), before, after, invoice_id | (workspace_id, created_at) |
| `usage_counters` | workspace_id, metric, period_start, value | uq (workspace_id, metric, period_start) |

`plan_snapshot` keeps the code, name and unit price at the time of the invoice, so later price edits do not rewrite history.

## Seed plans

Prices are placeholders to confirm before launch.

| Code | Per seat, month / year (VND) | Limits | Features | Audit log |
|------|------------------------------|--------|----------|-----------|
| `free` | - | `Seats` 5, `Stakeholders` 2, `Projects` 3, `StorageMb` 500, `AiRequests` 50 | none | 7 days |
| `team-2026` | 150,000 / 1,500,000, min 2 seats | `Stakeholders` 10, `Projects` 20; per seat `StorageMb` 2048, `AiRequests` 200 | `Webhooks` `Integrations` `Mcp` `Automation` `Testing` | 90 days |
| `business-2026` | 300,000 / 3,000,000, min 2 seats | `Stakeholders` 50; per seat `StorageMb` 10240, `AiRequests` 1000 | Team + `PerformanceKpis` | 365 days |
| `enterprise` | by contract | unlimited | all | unlimited |

A new workspace gets a 14-day trial of `business-2026` with 10 seats. An expired, canceled or missing subscription gets `free` entitlements.

## Lifecycle

| From | Event | To |
|------|-------|----|
| - | workspace created | `Trialing` |
| `Trialing` | invoice paid | `Active` |
| `Trialing` | trial ends | `Expired` |
| `Active` | period ends, renewal unpaid | `PastDue` (grace 7 days) |
| `Active` | period ends and `cancel_at_period_end` | `Canceled` |
| `PastDue` | invoice paid | `Active` |
| `PastDue` | grace ends | `Expired` |
| `Expired`, `Canceled` | invoice paid | `Active` |

Paid entitlements apply in `Trialing`, `Active` and `PastDue`. Transitions are pure functions in `domain/`, taking the current time from the `Clock` port.

A bank transfer cannot be charged automatically, so renewal is always a new invoice the customer pays.

## Changes

| Change | When it applies | Charge |
|--------|-----------------|--------|
| Buy from trial, free or expired | on payment; period starts then | seats x unit price |
| Renew | on payment; period starts at the old end (at payment time if already expired) | seats x unit price |
| Add seats or upgrade | on payment; period end unchanged | (new total - old total) x remaining days / period days, rounded up to 1,000 VND |
| Remove seats, downgrade, change interval | at next renewal (`pending_change`) | none |
| Cancel | at period end; can be undone until then | none, no automatic refund |

Seats can never go below the seats in use or below the plan minimum.

## Rules

- Entitlements are cached 60 seconds and invalidated on any subscription or plan change.
- Gate creation only. A downgrade never deletes or blocks existing data. Background work of a lost feature is skipped quietly.
- Writes carry the read `version`; a stale write is 409 "Send the version you read, so a change made since then is not overwritten."
- At most one `Open` invoice per workspace. Creating a new one voids the previous one.
- Plan code never changes. While a plan has subscribers its pricing fields are locked. `free`, `enterprise` and the trial plan are protected; built-in plans are archived, not deleted.
- Every change writes a `subscription_events` row with the actor.
- Prices and totals are computed on the server. The client sends plan code, interval and seats only.

## Entitlements port

The `billing` module replaces `adapters/entitlements/allow-all-entitlements.ts` and keeps the interface in `core/ports/entitlements.ts`.

| Method | Behaviour |
|--------|-----------|
| `ensureFeature(feature)` | 403 `feature_not_in_plan` when missing |
| `hasFeature(feature)` | boolean, for background work |
| `ensureCanAdd(limit, count)` | 409 `quota_exceeded` {limit, used, max} |
| `getLimit(limit)` | number, or `null` for unlimited |
| `consumeMeter(meter, amount)` | atomic `$inc` on `usage_counters` with the maximum in the filter |

Usage of `Seats`, `Stakeholders` and `Projects` is counted from live data through the owning module's facade, never from a stored counter. Seat checks count pending invitations.

## API

| Method and path | Who | Purpose |
|-----------------|-----|---------|
| `GET /api/billing/subscription` | owner, admin | plan, status, seats, usage against limits |
| `GET /api/billing/plans` | owner, admin | public plans |
| `POST /api/billing/quote` | owner | amount and period for {planCode, interval, seats} |
| `POST /api/billing/invoices` | owner | create an invoice from the same input |
| `GET /api/billing/invoices`, `GET /api/billing/invoices/:id` | owner, admin | history, status polling |
| `POST /api/billing/invoices/:id/void` | owner | abandon an open invoice |
| `POST /api/billing/subscription/cancel`, `.../resume` | owner | set or clear `cancel_at_period_end` |
| `PUT /api/billing/subscription/next-change` | owner | seats, plan or interval from next renewal |
| `GET /api/platform/subscriptions?status&plan&provider` | platform admin | all workspaces |
| `PUT /api/platform/subscriptions/:workspaceId` | platform admin | set plan, seats, period, overrides; `provider = Manual`, notes required |
| `GET/POST/PUT/DELETE /api/platform/plans[/:code]` | platform admin | plan management |

Platform routes answer others with "Only platform administrators can manage subscriptions."

## Jobs and notifications

| Job | Schedule | Work |
|-----|----------|------|
| Lifecycle | hourly | apply transitions, create renewal invoices 7 days before the period ends |
| Invoice expiry | hourly | `Open` past `expires_at` becomes `Expired` |

Email the owner: invoice created, payment received, 7 and 3 days before the end, entering `PastDue`, expiry, trial ending. Jobs are idempotent: each reminder is recorded once per invoice or period.

A renewal invoice stays open until the grace period ends; other invoices expire after 48 hours.

## Module layout

```
modules/billing/
├── domain/            # lifecycle, pricing and proration, entitlement merge, events
├── application/
│   ├── ports/         # PlanRepository, SubscriptionRepository, InvoiceRepository, PaymentProvider
│   ├── use-cases/     # quote, create-invoice, apply-payment, cancel, admin edits
│   ├── queries/       # subscription view, usage, invoice list
│   └── event-handlers/# start trial on WorkspaceCreated
├── infrastructure/    # persistence, sepay/ (F17)
├── presentation/      # http controllers, jobs
├── billing.facade.ts  # implements Entitlements
└── index.ts
```

Other modules depend only on the `Entitlements` port. `billing` reads seat and project counts through the `workspaces` and `projects` facades.

## Frontend

| Screen | Content |
|--------|---------|
| `/billing` | current plan, status banner (trial, past due, expired), usage meters, invoice history, cancel or resume |
| Plan picker | plans, month/year toggle, seat stepper, live quote from the server |
| Checkout | see [F17](17-payments-sepay.md#checkout-screen) |
| `/platform/subscriptions` | table and editor with stale-version banner |
| `/platform/plans` | editor; locked fields disabled; limits form with JSON fallback |

Quota and feature errors anywhere show an upgrade prompt linking to `/billing`. Non-owners see who to ask instead of a buy button.

## Build order

1. Domain: lifecycle, pricing, proration, entitlement merge (unit tests first).
2. Plans and subscriptions persistence, seed, trial on workspace creation.
3. `Entitlements` implementation; remove the allow-all adapter.
4. Workspace billing queries and screens; platform administration.
5. Invoices and F17 payments.
6. Lifecycle jobs and emails.

Existing workspaces without a subscription get a trial when step 2 ships.

## Tests

Limits per seat; every transition including grace and cancel; proration rounding and month lengths; stale writes; downgrade keeps data; isolation between workspaces; only owners can buy.
