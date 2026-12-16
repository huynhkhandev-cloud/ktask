# F08. Queries, Dashboard Widgets, Reports, Export

## Data

`saved_queries`, `dashboard_widgets`, `reports`.

## API (`/api/work-items`)

`POST /query` (ad hoc), `GET /saved-queries/presets`, `GET/POST/PUT/DELETE /saved-queries[/:id]` (`projectId`), `GET /saved-queries/:id/run?page&pageSize`, `GET/POST/DELETE /dashboard-widgets[/:id]`, `GET/POST/PUT/DELETE /reports[/:id]`.

## Query definition

Conditions `{field, op, values}` with match all/any, sort list, group by.

- Fields: type, status, priority, assignee, reporter, sprint, parent, title, description, dueDate, createdAt, updatedAt, storyPoints, estimateHours, spentHours, isArchived, number, labels; time-log fields loggedAt, logger/loggedBy, loggedWeek, loggedMonth.
- Operators: eq(=,==), neq(!=,<>), in, notin, lt, lte, gt, gte, contains(like), isempty, isnotempty. Unknown -> "Unknown operator '{x}'."
- Date tokens: `@today, @now, @yesterday, @tomorrow, @startofweek (Monday), @startofmonth, @startofquarter, @startofyear` with optional `+/-N` and unit `d, w, h, m`.
- Group by type, priority, status, and others **(verify)**; sort whitelist.

**Security**: the definition is translated through a field and operator whitelist into a Mongo filter. Never pass client objects to the driver. The workspace and project filter is added by the server. Escape regex input.

## Rules

Name 1-200, description <= 2000. Scope Personal or Project; only the owner edits or deletes personal ones: "Only the owner can edit this saved query." Reports have at most 50 panels. Widgets: pin needs DashboardPinManage for project scope; "You can only remove your own dashboard widgets."

## Frontend

**Queries** tab: builder rows, presets, results table and chart (bar, line, pie, with date buckets and log axis option), save and share, AI query builder (F14). **Reports** tab: grid of panels from saved queries. **Dashboard**: summary, my work, pinned queries. **Workspace Reports** page: cross-project figures. Export to CSV and Excel (escape cells starting with `= + - @`).

## Tests

Translator table tests per field and operator; injection attempts; date tokens at month and quarter edges; ownership.
