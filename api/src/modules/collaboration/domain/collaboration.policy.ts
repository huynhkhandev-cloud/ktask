/**
 * Extracts unique user IDs from `@[Display Name](user:{id})` tokens.
 * Malformed tokens (missing brackets, empty id, whitespace/newlines in id) are ignored.
 */
const MENTION_REGEX = /@\[[^\]\r\n]{1,120}\]\(user:([a-zA-Z0-9_-]{1,64})\)/g;

export function parseMentionUserIds(body: string): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const match of body.matchAll(MENTION_REGEX)) {
    const id = match[1];
    if (id && !seen.has(id)) {
      seen.add(id);
      ordered.push(id);
    }
  }
  return ordered;
}

export function diffAddedMentions(
  previousMentionedIds: readonly string[],
  nextMentionedIds: readonly string[],
  authorId: string,
): string[] {
  const prev = new Set(previousMentionedIds);
  return nextMentionedIds.filter((id) => id !== authorId && !prev.has(id));
}

const INLINE_PREVIEW_PREFIXES = ['image/', 'video/'];
const INLINE_PREVIEW_EXACT = new Set(['application/pdf']);

export function isInlinePreviewableMime(contentType: string): boolean {
  const normalized = contentType.split(';')[0].trim().toLowerCase();
  if (normalized === 'image/svg+xml') return false; // Avoid XSS via inline SVG
  if (INLINE_PREVIEW_EXACT.has(normalized)) return true;
  return INLINE_PREVIEW_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

export function sanitizeAttachmentFilename(raw: string): string {
  const base = raw.split(/[/\\]/).pop() ?? 'attachment';
  const stripped = Array.from(base)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (code < 32 || code === 127 || '<>:"|?*'.includes(ch)) return '_';
      return ch;
    })
    .join('');
  const cleaned = stripped.replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') return 'attachment';
  return cleaned.slice(0, 200);
}

export function validateAttachmentSize(
  sizeBytes: number,
  maxMb: number,
): string | null {
  if (sizeBytes <= 0) return 'File cannot be empty.';
  const maxBytes = maxMb * 1024 * 1024;
  if (sizeBytes > maxBytes) {
    return `File is too large. The maximum attachment size is ${maxMb} MB.`;
  }
  return null;
}
