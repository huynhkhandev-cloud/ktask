# F11. Analytics and Performance

## API (`/api/analytics`)

| Path | Permission |
|------|-----------|
| /project/:id/health, velocity, breakdown, blocked, flow-metrics, cfd?days | ProjectRead |
| /sprint/:id/health | ProjectRead |
| /project/:id/workload, member-workload, member-performance, member-activity | AnalyticsSensitiveView |
| GET/PUT /project/:id/targets | view / AnalyticsSensitive |
| /project/:id/performance-trend | AnalyticsSensitiveView **(verify)** |
| /sprint/:id/capacity | AnalyticsSensitiveView |
| /me/performance?period&projectId | self |
| /members/:userId/performance | workspace owner |
| GET/PUT /performance-settings | read / admin **(verify)** |

Routes without a project id are denied unless explicitly marked.

## Calculations

- **Project health** = 100 - 60 x overdue/open - 25 x blocked/open - 15 x aging/open (no open items -> 100). Aging = in progress longer than 5 days.
- **Sprint health**, burndown, velocity **(verify formulas)**.
- **Flow**: cycle time (first InProgress -> Done), lead time (created -> Done), efficiency (capped 100), throughput per week, cumulative flow by status category.
- **Load level**: no active items = idle; in progress > WIP cap = overloaded; equal = atCapacity; else balanced.
- Capacity default 40 h per sprint, 4 h per story point.
- Member activity range: both `from` and `to` or neither, `to` after `from`, bounded maximum.

## Performance score

Period week (Monday), month or quarter, in the settings time zone (default `Asia/Ho_Chi_Minh`). Counts Task and Bug; item weight = story points (default 1).

| Component | Value | Weight |
|-----------|-------|--------|
| On-time | on-time completed points / completed points with due date | 30 |
| Quality | 100 - reopen rate (penalty n(n+1)/2 per item) | 30 |
| Output | completed vs average of the previous 4 periods, capped 100 | 25 |
| Overdue control | 100 - overdue open points / open points with due date | 15 |

Score = weighted mean of components that have data; none -> no score. Stage: below 30 low, above 65 high, else medium. Settings: weights 0-100. Messages: "period must be week, month or quarter.", "That member is not available in this workspace." Check order for other-member view: auth, owner (empty 403), membership (404), period (400), project access (403).

## Targets and alerts

Targets are the built-in KPIs for WIP per member, throughput and cycle time (F12). Daily job stores snapshots and sends overload alerts, suppressed for 3 days per user and type.

## Frontend

Workload (member cards, load level, trend chart), Member Report (period, activity timeline), My Performance and Performances (score, components with plain-language explanation, export to Excel), Settings -> Performance score. Missing values show a dash, never 0.

## Tests

Time zone and period boundaries; empty data; reopen penalty; permission tiers.
