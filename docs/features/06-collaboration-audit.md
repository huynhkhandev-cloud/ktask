# F06. Comments, Mentions, Attachments, History

## Data

`comments`, `activity_logs`, `attachments`, `audit_entries`.

## API (`/api/work-items/:workItemId`)

| Method | Path | Notes |
|--------|------|-------|
| GET | /comments?skip&take | paged |
| POST / PUT / DELETE | /comments[/:commentId] | edit and delete own only; CommentWrite |
| GET | /activity | |
| GET / POST | /attachments | multipart upload |
| DELETE | /attachments/:attachmentId | |
| GET | /audit and /api/projects/:projectId/audit | AuditRead |

## Rules

- Mentions: stored as `@[Display Name](user:{id})` tokens inserted by the mention picker; the server reads ids from the tokens and keeps only workspace members. Notify each mentioned member once, never the author; on edit notify only newly added.
- Attachments: limit `ATTACHMENT_MAX_MB` (100): "File is too large. The maximum attachment size is {n} MB." Storage key is server generated; validate content type and sanitise names; download through short-lived signed URL; images, video and PDF preview inline, everything else downloads. Count bytes against `StorageMb`.
- Realtime: `work_item.comment_changed`, `work_item.activity`.
- Audit actions: Created, Updated, StatusChanged, AssigneeChanged, Archived, Restored, Deleted, MemberAdded, MemberRemoved, MemberRoleChanged for entities WorkItem and Project. Written by event handlers, append only. Plan `AuditLogDays` limits what is visible, nothing is deleted.

## Backend

`modules/collaboration` and `modules/audit`; `FileStorage` port (S3 adapter).

## Frontend

Comment list with editor, markdown toolbar and mention picker; attachment dropzone with progress and a gallery page; activity and audit timeline with readable values (resolve status and user ids).

## Tests

Mention parsing (malformed tokens, non-members); ownership; size limit; signed URL expiry; audit entries per action.
