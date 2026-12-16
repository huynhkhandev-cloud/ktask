import { createHmac, timingSafeEqual } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, extname, normalize, resolve, sep } from 'node:path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../core/config/env';
import type {
  FileStorage,
  PutFileInput,
  SignedUrlParams,
  StoredFile,
  StoredFileStream,
} from '../../core/ports/file-storage';

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.zip': 'application/zip',
};

@Injectable()
export class LocalFileStorage implements FileStorage {
  private readonly rootDir: string;
  private readonly signingSecret: string;
  private readonly defaultTtlSeconds: number;

  constructor(config: ConfigService<Env, true>) {
    this.rootDir = resolve(config.get('LOCAL_STORAGE_DIR', { infer: true }));
    this.signingSecret = config.get('SIGNED_URL_SECRET', { infer: true });
    this.defaultTtlSeconds = config.get('SIGNED_URL_TTL_SECONDS', {
      infer: true,
    });
  }

  async put(input: PutFileInput): Promise<StoredFile> {
    const safeKey = this.sanitizeKey(input.key);
    const fullPath = this.resolvePath(safeKey);
    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, input.body);
    return { key: safeKey, url: this.resolveUrl(safeKey)! };
  }

  async delete(key: string): Promise<void> {
    const safeKey = this.sanitizeKey(key);
    const fullPath = this.resolvePath(safeKey);
    try {
      await unlink(fullPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  async getStream(key: string): Promise<StoredFileStream | null> {
    const safeKey = this.sanitizeKey(key);
    const fullPath = this.resolvePath(safeKey);
    try {
      const info = await stat(fullPath);
      if (!info.isFile()) return null;
    } catch {
      return null;
    }
    const contentType =
      MIME_BY_EXT[extname(safeKey).toLowerCase()] ?? 'application/octet-stream';
    return { stream: createReadStream(fullPath), contentType };
  }

  resolveUrl(key: string | null | undefined): string | null {
    if (!key) return null;
    if (/^https?:\/\//i.test(key)) return key;
    const safeKey = this.sanitizeKey(key);
    return `/api/identity/files/${safeKey}`;
  }

  signDownload(key: string, ttlSeconds?: number): SignedUrlParams {
    const safeKey = this.sanitizeKey(key);
    const expiresAt =
      Math.floor(Date.now() / 1000) + (ttlSeconds ?? this.defaultTtlSeconds);
    const signature = this.computeHmac(safeKey, expiresAt);
    return { expiresAt, signature };
  }

  verifyDownloadSignature(
    key: string,
    expiresAt: number,
    signature: string,
  ): boolean {
    if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) {
      return false;
    }
    const safeKey = this.sanitizeKey(key);
    const expected = this.computeHmac(safeKey, expiresAt);
    const expectedBuf = Buffer.from(expected, 'utf8');
    const actualBuf = Buffer.from(signature, 'utf8');
    if (expectedBuf.length !== actualBuf.length) return false;
    return timingSafeEqual(expectedBuf, actualBuf);
  }

  private computeHmac(safeKey: string, expiresAt: number): string {
    return createHmac('sha256', this.signingSecret)
      .update(`${safeKey}:${expiresAt}`)
      .digest('hex');
  }

  private sanitizeKey(raw: string): string {
    const cleaned = normalize(raw)
      .replace(/^(\.\.(\/|\\|$))+/, '')
      .replace(/^\/+/, '');
    if (!cleaned || cleaned.includes('..')) {
      throw new Error('Invalid storage key.');
    }
    return cleaned.split(sep).join('/');
  }

  private resolvePath(safeKey: string): string {
    const target = resolve(this.rootDir, safeKey);
    if (!target.startsWith(`${this.rootDir}${sep}`) && target !== this.rootDir) {
      throw new Error('Storage path escapes root directory.');
    }
    return target;
  }
}
