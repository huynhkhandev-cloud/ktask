# F07. Notifications and Realtime

## Data

`notifications`, `notification_preferences`, `email_templates`, `email_brandings`.

## API (`/api/notifications`)

| Method | Path |
|--------|------|
| GET | /, /unread-count |
| POST | /:id/read, /read-all |
| GET / PUT | /email-preferences |
| GET | /admin/email-settings |
| PUT | /admin/email-settings/branding, /admin/email-templates/:eventType |
| POST | /admin/email-templates/:eventType/reset, /preview |

Admin routes need workspace admin or owner.

Intentionally dropped: the legacy `GET/PUT /teams-preferences` (chat-bot channel).

## Events

| Event type | Recipients |
|-----------|-----------|
| WorkItemAssigned | new assignee |
| WorkItemStatusChanged | assignee and effective reporter, not the actor |
| Mention | mentioned users |
| ProjectMemberAdded, ProjectMemberRoleChanged | that member |
| WorkItemOverdue | daily digest per person (max 20 items listed) |
| StakeholderInvited | invitee (email only, no account yet) |
| AutomationTriggered, Escalation, KPI and overload alerts | per rule |

## Rules

- One pipeline: save in-app row -> push over socket -> email if mail enabled, flow enabled (workspace template else config), user preference on, recipient has an email.
- Unknown flow: "Unknown email flow."
- Senders never throw into the use case; failures are logged and retried by the queue.
- Templates use `{{placeholder}}`; values are HTML-escaped, admin markup is trusted but sanitised on save; one responsive layout; links built from `APP_BASE_URL`.

## Realtime (Socket.IO)

Authenticate the handshake with the session cookie; check the Origin. Rooms `user:{id}` and `project:{id}`; `project:join` verifies ProjectRead: "You are not a member of this project." Server events: `notification.received`, `presence.changed`, `work_item.activity`, `work_item.comment_changed`, `work_item.deleted`, `project.activity`. Use the Redis adapter when scaling. Clients refetch queries on reconnect.

## Frontend

Bell with unread count and list; deep links by resource type; Settings -> Notifications (per flow toggles); Settings -> Email Templates (branding, editor, preview, reset); `useRealtime()` maps events to query invalidation; presence avatars on board and workload.

## Tests

Gate order; actor excluded; room authorization; preference off; template escaping.
