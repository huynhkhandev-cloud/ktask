/**
 * Ensures post-auth redirects stay on the same site (relative paths only).
 * Rejects protocol-relative URLs (`//evil.com`), backslashes, and control chars.
 */
export function sanitizeReturnTo(
  raw: string | undefined | null,
  fallback = '/dashboard',
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /[\r\n\0]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}
