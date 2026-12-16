import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const WORK_ITEM_KEY_REGEX = /\b([A-Z0-9]{1,10}-\d+)\b/g;

export function extractWorkItemKeys(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const match of text.matchAll(WORK_ITEM_KEY_REGEX)) {
    const key = match[1].toUpperCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

export function detectStatusDirective(
  text: string,
): 'Done' | 'InProgress' | null {
  if (/(?:^|\s)#close\b/i.test(text)) return 'Done';
  if (/(?:^|\s)#(?:in-progress|wip)\b/i.test(text)) return 'InProgress';
  return null;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export function signWebhookBody(secret: string, body: string): string {
  return `sha256=${createHmac('sha256', secret).update(body, 'utf8').digest('hex')}`;
}

/** Backoff schedule in minutes: min(60, 2^attempt), up to 5 attempts. */
export function computeRetryBackoffMinutes(attempt: number): number {
  return Math.min(60, 2 ** Math.max(1, attempt));
}

export function encryptSecret(plaintext: string, masterKey: string): string {
  const key = createHash('sha256').update(masterKey).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

export function decryptSecret(ciphertext: string, masterKey: string): string {
  const [ivHex, tagHex, dataHex] = ciphertext.split(':');
  if (!ivHex || !tagHex || !dataHex) throw new Error('Malformed secret.');
  const key = createHash('sha256').update(masterKey).digest();
  const decipher = createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivHex, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const dec = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return dec.toString('utf8');
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

export function isPrivateOrBlockedIp(ip: string): boolean {
  const lower = ip.toLowerCase().trim();
  if (lower.startsWith('::ffff:')) {
    return isPrivateIpv4(lower.slice(7));
  }
  const v = isIP(lower);
  if (v === 4) return isPrivateIpv4(lower);
  if (v === 6) {
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // fc00::/7 ULA
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    return false;
  }
  return true;
}

export async function assertSafeWebhookUrl(
  rawUrl: string,
  domainAllowlist?: readonly string[],
  dnsLookup: (host: string) => Promise<Array<{ address: string }>> = (host) =>
    lookup(host, { all: true }),
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid webhook URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Webhook URL must use http or https.');
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Webhook target host is not allowed.');
  }
  if (domainAllowlist && domainAllowlist.length > 0) {
    const allowed = domainAllowlist.some(
      (d) => host === d.toLowerCase() || host.endsWith(`.${d.toLowerCase()}`),
    );
    if (!allowed) {
      throw new Error('Webhook host is not in the allowed domains list.');
    }
  }
  if (isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('Webhook URL cannot target private or internal IP addresses.');
    }
    return parsed;
  }
  const records = await dnsLookup(host);
  if (records.length === 0) {
    throw new Error('Webhook hostname could not be resolved.');
  }
  for (const rec of records) {
    if (isPrivateOrBlockedIp(rec.address)) {
      throw new Error('Webhook URL resolves to a private or internal IP address.');
    }
  }
  return parsed;
}
