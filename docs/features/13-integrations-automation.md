# F13. Git/CI Integrations, Webhooks, Automation

## Inbound: GitLab and Jenkins

`GET/POST/DELETE /api/projects/:id/integrations`, `GET .../:integId/secret` (IntegrationManage; feature Integrations). `POST /api/integrations/gitlab/webhook/:integrationId` verifies `X-Gitlab-Token`; `.../jenkins/...` verifies the `Authorization: Bearer` secret. `GET /api/work-items/:id/external-refs`.

Messages mentioning keys `\b([A-Z0-9]{1,10}-\d+)\b` create refs (Commit, MergeRequest, Note, Build). `#close` moves to a Done status, `#in-progress` or `#wip` to InProgress. Build status Started, Success, Failed, Aborted, Unstable. Constant-time secret comparison; idempotent by external id; if the plan lacks the feature answer 200 and ignore.

## Outbound webhooks

`GET/POST /api/webhooks/project/:id`, `DELETE /api/webhooks/:id` (WebhookManage; feature Webhooks). Headers `X-Ktask-Event`, `X-Ktask-Signature` (HMAC-SHA256 of body). Up to 5 attempts, backoff `min(60, 2^attempt)` minutes, then dead letter. Optional domain allow-list; block private addresses after DNS resolution; no redirects; timeout.

## Automation

`GET /api/automation/rules?projectId`, `GET/POST/PUT/DELETE /api/automation/rules[/:id]`, `PATCH /:id/toggle` (AutomationManage; feature Automation).

Triggers: TaskCreated, TaskMoved, TaskAssigned, TaskOverdue, SprintStarted, SprintClosed, BlockerExceeded, CommentAdded. Actions: SendWebhook, CreateTask, ChangeStatus, AssignToUser, AddLabel, SendNotification, EscalateToManager.

The legacy system wires only TaskCreated, TaskMoved, TaskAssigned and runs only SendWebhook, SendNotification, EscalateToManager. Implement those first; show the others as unavailable until built.

Conditions: `[{field, op: eq|neq|contains|exists|notexists, value}]`, all must match. Invalid conditions must be rejected on save and the rule skipped at run time (do not treat as match). A rule action must not trigger itself (depth limit).

## Frontend

Settings -> Integrations (add, copy webhook URL and secret), Webhooks, Automation (rule builder, toggle, run count). Work item page shows external refs.

## Tests

Signature verification, SSRF cases, retry schedule, key parsing, loop guard.
