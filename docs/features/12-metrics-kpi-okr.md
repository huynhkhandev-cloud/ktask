# F12. Metrics, KPI, OKR

## Concepts

- **Metric**: a calculation defined by data (spec).
- **KPI**: metric + target + warning + review period.
- **Objective / Key result**: goal with metric-backed progress, never stored.

## Spec

```ts
{ filter?: {match:'All'|'Any', conditions:[{field,op,values}]},
  aggregation?: {type:'Count'|'Sum'|'Avg'|'Min'|'Max'|'Percentile'|'Ratio', field?, percentile?, numerator?, denominator?, numeratorField?, denominatorField?},
  window?: {field:'completedAt', from?, to?},
  groupBy?, unit:'Count'|'Percentage'|'Days'|'Hours'|'Minutes'|'Points',
  includeArchived:false, source:'WorkItems'|'TestResults' }
```

Direction `Increase|Decrease`. Scope ladder Workspace -> ProjectGroup -> Project -> Member.

## API (`/api/metrics`)

`GET /fields?source`, `GET/POST/PUT/DELETE /definitions[/:id]`, `POST /preview`, `GET /definitions/:id/value`, `/trend`, `GET /key-results/:id/trend`, `GET/POST/PUT/DELETE /kpis[/:id]`, `GET/POST/PUT/DELETE /objectives[/:id]`, `POST /objectives/:id/key-results`, `PUT/DELETE /key-results/:id`. Creating KPIs and objectives needs feature `PerformanceKpis`.

## Rules

- A ratio needs a numerator condition; percentile 0-100; field aggregations need a field; percentage unit requires Ratio.
- Built-ins cannot be edited or deleted; a metric in use cannot be deleted. KPI or key result may use only built-in, unscoped or same-scope metrics. Shared definitions need workspace admin.
- Null measures are dropped, not zeroed; zero denominator = no data. Every value carries `sampleSize`; no data never alerts.
- KPI status: NoData; OnTrack if target met by direction; AtRisk within warning; else OffTrack. Grouped metrics are judged on the worst bucket.
- Key result progress = clamp((current - start)/(target - start), 0, 1). Windowed metrics use the objective period (end date inclusive).
- Per-person numbers (member scope, group by assignee/reporter, or a condition on them) need `AnalyticsSensitiveView`. `executedBy` counts too.
- Trends require access to every project in the scope. Periods end after they start.

## Built-in metrics

on_time_completion_rate, avg_cycle_time_days, throughput_per_week, wip_per_member, overdue_rate, p95_cycle_time_days, completed_story_points, blocked_items, test_pass_rate, test_first_pass_rate, test_block_rate, test_executions, avg_test_execution_minutes, test_defect_yield. Seed with fixed ids. Time windows: month-to-date (`@startofmonth` to `@today+1d`) or last 7 days.

## Backend

One engine: each source supplies only a field whitelist and an aggregation-pipeline projection; filtering, windows, aggregations, percentile and rounding (2 decimals) live in one shared implementation with golden tests. Computed fields (isDone, isOpen, isOverdue, isOnTime, isBlocked, cycle and lead time) are pipeline stages. Authorization happens in one evaluation service; the executor is never exposed directly.

## Frontend

Metrics tab and Goals page share a scope-agnostic panel: KPI cards, objective cards, metric builder (source selector; field list from API; switching source clears field choices), preview, trends.
