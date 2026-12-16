import {
  assertSafeWebhookUrl,
  computeRetryBackoffMinutes,
  constantTimeEqual,
  decryptSecret,
  detectStatusDirective,
  encryptSecret,
  extractWorkItemKeys,
  isPrivateOrBlockedIp,
  signWebhookBody,
} from './integrations.policy';

describe('integrations & webhooks domain policy', () => {
  it('parses work item keys and status directives accurately', () => {
    expect(
      extractWorkItemKeys('Fix CORE-12 and PROJ2-99 (#close) duplicate CORE-12'),
    ).toEqual(['CORE-12', 'PROJ2-99']);
    expect(detectStatusDirective('Done CORE-1 #close')).toBe('Done');
    expect(detectStatusDirective('Starting CORE-2 #wip')).toBe('InProgress');
    expect(detectStatusDirective('Working #in-progress on CORE-3')).toBe(
      'InProgress',
    );
    expect(detectStatusDirective('Regular commit message')).toBeNull();
  });

  it('signs webhook payloads with HMAC-SHA256 and encrypts/decrypts secrets', () => {
    const sig = signWebhookBody('top-secret', '{"event":"task.created"}');
    expect(sig).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(constantTimeEqual(sig, sig)).toBe(true);
    expect(constantTimeEqual(sig, `${sig}x`)).toBe(false);

    const enc = encryptSecret('my-webhook-token', 'master-key-123456');
    expect(enc).not.toContain('my-webhook-token');
    expect(decryptSecret(enc, 'master-key-123456')).toBe('my-webhook-token');
  });

  it('computes exponential retry backoff capped at 60 minutes', () => {
    expect(computeRetryBackoffMinutes(1)).toBe(2);
    expect(computeRetryBackoffMinutes(2)).toBe(4);
    expect(computeRetryBackoffMinutes(3)).toBe(8);
    expect(computeRetryBackoffMinutes(5)).toBe(32);
    expect(computeRetryBackoffMinutes(7)).toBe(60);
  });

  it('blocks private, loopback, metadata, and IPv6 ULA/link-local addresses (SSRF)', async () => {
    expect(isPrivateOrBlockedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrBlockedIp('10.0.0.1')).toBe(true);
    expect(isPrivateOrBlockedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrBlockedIp('172.16.5.1')).toBe(true);
    expect(isPrivateOrBlockedIp('192.168.1.10')).toBe(true);
    expect(isPrivateOrBlockedIp('::1')).toBe(true);
    expect(isPrivateOrBlockedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrBlockedIp('fe80::1')).toBe(true);
    expect(isPrivateOrBlockedIp('8.8.8.8')).toBe(false);

    await expect(
      assertSafeWebhookUrl('http://169.254.169.254/latest/meta-data/'),
    ).rejects.toThrow(/private/i);
    await expect(
      assertSafeWebhookUrl('https://internal.example.com/hook', undefined, async () => [
        { address: '10.1.2.3' },
      ]),
    ).rejects.toThrow(/private/i);
    await expect(
      assertSafeWebhookUrl('https://hooks.acme.dev/ktask', undefined, async () => [
        { address: '93.184.216.34' },
      ]),
    ).resolves.toBeInstanceOf(URL);
  });
});
