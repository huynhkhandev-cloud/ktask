import {
  diffAddedMentions,
  isInlinePreviewableMime,
  parseMentionUserIds,
  sanitizeAttachmentFilename,
  validateAttachmentSize,
} from './collaboration.policy';

describe('collaboration domain policies', () => {
  it('extracts deduplicated user IDs and ignores malformed tokens', () => {
    const body =
      'Hey @[Alice](user:u-1), cc @[Bob Smith](user:u-2) and @[Alice](user:u-1). ' +
      'Malformed: @[Bad](user:) @[Space](user:bad id) @(user:u-3) @[NoClose](user:u-4';
    expect(parseMentionUserIds(body)).toEqual(['u-1', 'u-2']);
  });

  it('excludes author and previously mentioned users on comment edit', () => {
    expect(diffAddedMentions(['u-1'], ['u-1', 'u-2', 'author'], 'author')).toEqual([
      'u-2',
    ]);
  });

  it('enforces attachment size limit with exact error message', () => {
    expect(validateAttachmentSize(10 * 1024 * 1024, 100)).toBeNull();
    expect(validateAttachmentSize(101 * 1024 * 1024, 100)).toBe(
      'File is too large. The maximum attachment size is 100 MB.',
    );
  });

  it('allows inline preview for safe images, video, and PDF only', () => {
    expect(isInlinePreviewableMime('image/png')).toBe(true);
    expect(isInlinePreviewableMime('video/mp4')).toBe(true);
    expect(isInlinePreviewableMime('application/pdf')).toBe(true);
    expect(isInlinePreviewableMime('image/svg+xml')).toBe(false);
    expect(isInlinePreviewableMime('application/zip')).toBe(false);
  });

  it('sanitizes attachment filenames against traversal and control chars', () => {
    expect(sanitizeAttachmentFilename('../../secret/report?.pdf')).toBe('report_.pdf');
    expect(sanitizeAttachmentFilename('..')).toBe('attachment');
  });
});
