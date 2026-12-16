# F09. Wiki

## Data

`wiki_pages` (project_id, parent_id, title, content markdown, sort_order, soft delete).

## API (`/api/projects/:projectId/wiki`)

GET `` (tree), GET `/:pageId`, POST ``, PUT `/:pageId`, POST `/:pageId/move` `{newParentId, newSortOrder}`, DELETE `/:pageId`. Read: ProjectRead. Write: WikiWrite.

## Rules

Title 1-300. New page goes last among siblings. Move refuses itself and its descendants. Delete soft-deletes the whole subtree in one operation. The page must belong to the project in the URL.

## Frontend

Two panes: tree (expand, drag to move) and page (rendered markdown, edit mode with toolbar and preview, unsaved-change warning).

## Tests

Cycle refusal, cascade delete, cross-project access.
