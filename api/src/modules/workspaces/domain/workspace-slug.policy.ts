/**
 * Lowercase ASCII slug from a workspace name (accents dropped, `đ` -> `d`),
 * capped at 48 characters, falling back to `workspace`.
 */
export function buildWorkspaceSlug(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/đ/g, 'd');

  let slug = '';
  for (const ch of normalized) {
    if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) {
      slug += ch;
    } else if (
      (ch === ' ' || ch === '-' || ch === '_' || ch === '.') &&
      slug.length > 0 &&
      !slug.endsWith('-')
    ) {
      slug += '-';
    }
  }

  slug = slug.replace(/^-+|-+$/g, '');
  if (slug.length > 48) {
    slug = slug.slice(0, 48).replace(/-+$/g, '');
  }
  return slug.length === 0 ? 'workspace' : slug;
}
