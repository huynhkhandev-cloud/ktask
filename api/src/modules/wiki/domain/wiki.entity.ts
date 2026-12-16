export interface WikiPage {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly parentId: string | null;
  readonly title: string;
  readonly content: string;
  readonly sortOrder: number;
  readonly createdBy: string;
  readonly updatedBy: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** Collects a page and every descendant ID in one traversal. */
export function collectSubtreeIds(
  rootId: string,
  pages: ReadonlyArray<{ id: string; parentId: string | null }>,
): string[] {
  const childrenMap = new Map<string, string[]>();
  for (const p of pages) {
    if (!p.parentId) continue;
    const list = childrenMap.get(p.parentId) ?? [];
    list.push(p.id);
    childrenMap.set(p.parentId, list);
  }
  const visited = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const childId of childrenMap.get(current) ?? []) {
      if (!visited.has(childId)) {
        visited.add(childId);
        queue.push(childId);
      }
    }
  }
  return Array.from(visited);
}

/** Returns an error message if moving pageId under newParentId would create a cycle. */
export function validateWikiMove(
  pageId: string,
  newParentId: string | null,
  pages: ReadonlyArray<{ id: string; parentId: string | null }>,
): string | null {
  if (!newParentId) return null;
  if (newParentId === pageId) {
    return 'A wiki page cannot be moved under itself.';
  }
  const subtree = new Set(collectSubtreeIds(pageId, pages));
  if (subtree.has(newParentId)) {
    return 'A wiki page cannot be moved under one of its descendants.';
  }
  return null;
}
