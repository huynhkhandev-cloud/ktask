# 04. Frontend Foundation

## Routing (React Router)

| Route | Page | Guard |
|-------|------|-------|
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | auth | guest |
| `/invite/:token` | accept invitation | public |
| `/oauth/consent` | app consent | signed in |
| `/dashboard` | dashboard | any |
| `/my-tasks`, `/my-performance` | personal | member, not stakeholder |
| `/projects` | project list | member |
| `/projects/:id/{board,backlog,issues,queries,tests,reports,workload,metrics,member-report,retrospectives,wiki,dependencies,archived,settings}` | project tabs | per permission |
| `/projects/:id/work-items/:workItemId`, `.../attachments` | item detail | ProjectRead |
| `/teams` | members and invitations | admin |
| `/performances` | member performance | owner |
| `/reports` | workspace reports | admin or stakeholder |
| `/goals` | OKR and KPI | member |
| `/billing` | plan, usage, invoices, checkout | workspace owner or admin |
| `/platform/subscriptions`, `/platform/plans`, `/platform/payments` | operators | platform admin |
| `/settings`, `/users/:userId`, `/guide` | misc | any |

`/projects/:id` redirects to the board. `/profile` redirects to settings. Unknown routes show a not-found page inside the shell. A guarded route redirects to `/dashboard`.

## App shell

Sidebar sections: **Work** (Dashboard, My Tasks, My Performance, Projects), **Manage** (Teams, Performances, Reports, Goals & KPIs), **Platform** (Subscriptions, Plans, Payments), **Support** (User Guide, Settings). Header: workspace switcher, search, notifications bell, theme toggle, user menu. Project pages share a tab bar; Workload, Member Report and Settings appear only with permission.

Boot sequence: `GET /api/identity/me` -> choose workspace (stored on this device, else the only one, else `lastWorkspaceId`, else picker) -> set header -> render children only after `/me` answered for that workspace. Switching saves `PUT /api/identity/me/last-workspace` and reloads the app so no cache or socket room survives.

## API client

One `apiFetch` in `shared/lib`:
- `credentials: 'include'`, `X-Workspace-Id`, CSRF header on writes.
- 401 -> one handler (redirect to `/login?returnTo=`), latched so parallel requests trigger once.
- 403 `workspace_access_denied` -> clear stored workspace, go to `/dashboard`.
- Error message: field messages joined, else `error`.
- 204 or empty body -> `undefined`.
File upload and download use the same client.

## State

| Kind | Tool |
|------|------|
| Server data | TanStack Query; keys `[workspaceId, feature, ...]` |
| UI state | Zustand (small slices) |
| Shareable state (filters, tab, sprint) | URL search params |
| Per-user saved filters | `view-preferences` API |
| Forms | react-hook-form + zod from contracts |

Optimistic updates for board moves and votes: snapshot, apply, roll back and toast on failure.

## Design tokens (Tailwind v4, `@theme inline`)

| Token | Light | Dark |
|-------|-------|------|
| app-bg | #f3f5f9 | #0f141d |
| surface | #ffffff | #171c26 |
| surface-muted | #f8fafc | #1d2430 |
| line | #e2e8f0 | #2b3443 |
| text | #111827 | #f8fafc |
| text-muted | #64748b | #a0aec0 |
| accent | #ff4b0b | #ff6a1a |
| accent-strong | #e63f00 | #ff8a3d |
| accent-soft | #fff1eb | rgb(255 75 11 / .18) |

Dark mode via `.dark` on `<html>`. The accent is a starting point; change it here if the Ktask brand picks another.

## Shared components

Button, Input, Select, Combobox, MultiCombobox, DatePicker, Dialog, ConfirmDialog, Dropdown, Tabs, Tooltip, Toast, Avatar, Badge, EmptyState, Skeleton, DataTable, MarkdownView, MarkdownEditor (toolbar, mentions), PresenceBadge, PageFrame, PageHeader.

## Quality bar

Every view has loading, empty, error and forbidden states. Keyboard access for drag and drop (dnd-kit sensors), focus management in dialogs, visible focus, reduced motion. Responsive 320-1920. Route-level code splitting; charts and markdown lazy-loaded; initial JS under 300 kB gzipped.

## Languages

The UI is Vietnamese and English. No literal user-facing text in components; see [F18](features/18-internationalization.md).
