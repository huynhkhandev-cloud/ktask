import { createHmac, timingSafeEqual } from 'node:crypto';
import { extname, normalize, sep } from 'node:path';
import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type {
  FileStorage,
  PutFileInput,
  SignedUrlParams,
  StoredFile,
  StoredFileStream,
} from '../../core/ports/file-storage';

export interface S3StorageConfig {
  readonly bucket: string;
  readonly region: string;
  readonly endpoint?: string;
  readonly accessKey?: string;
  readonly secretKey?: string;
  readonly forcePathStyle: boolean;
  readonly signingSecret: string;
  readonly defaultTtlSeconds: number;
}

export interface S3CommandExecutor {
  send(command: unknown): Promise<unknown>;
}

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

/**
 * S3-compatible object storage adapter (AWS S3, MinIO, Cloudflare R2).
 * Uses the same signed-URL HMAC contract as LocalFileStorage so attachment & avatar
 * routes stay storage-agnostic.
 */
export class S3FileStorage implements FileStorage {
  private readonly client: S3CommandExecutor;
  private readonly bucket: string;
  private readonly signingSecret: string;
  private readonly defaultTtlSeconds: number;

  constructor(config: S3StorageConfig, clientOverride?: S3CommandExecutor) {
    this.bucket = config.bucket;
    this.signingSecret = config.signingSecret;
    this.defaultTtlSeconds = config.defaultTtlSeconds;
    this.client =
      clientOverride ??
      new S3Client({
        region: config.region,
        endpoint: config.endpoint,
        forcePathStyle: config.forcePathStyle,
        ...(config.accessKey && config.secretKey
          ? {
              credentials: {
                accessKeyId: config.accessKey,
                secretAccessKey: config.secretKey,
              },
            }
          : {}),
      });
  }

  async put(input: PutFileInput): Promise<StoredFile> {
    const safeKey = this.sanitizeKey(input.key);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: safeKey,
        Body: input.body,
        ContentType: input.contentType,
      }),
    );
    return { key: safeKey, url: this.resolveUrl(safeKey)! };
  }

  async delete(key: string): Promise<void> {
    const safeKey = this.sanitizeKey(key);
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: safeKey,
      }),
    );
  }

  async getStream(key: string): Promise<StoredFileStream | null> {
    const safeKey = this.sanitizeKey(key);
    try {
      const response = (await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: safeKey,
        }),
      )) as { Body?: unknown; ContentType?: string };
      if (!response.Body) return null;
      const stream = this.toReadable(response.Body);
      const contentType =
        response.ContentType ??
        MIME_BY_EXT[extname(safeKey).toLowerCase()] ??
        'application/octet-stream';
      return { stream, contentType };
    } catch (err) {
      const name = (err as { name?: string })?.name;
      const status = (err as { $metadata?: { httpStatusCode?: number } })
        ?.$metadata?.httpStatusCode;
      if (name === 'NoSuchKey' || status === 404) {
        return null;
      }
      throw err;
    }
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

  private toReadable(body: unknown): Readable {
    if (body instanceof Readable) return body;
    if (Buffer.isBuffer(body) || body instanceof Uint8Array) {
      return Readable.from([body]);
    }
    if (
      typeof body === 'object' &&
      body !== null &&
      'transformToByteArray' in body &&
      typeof (body as { transformToByteArray?: unknown }).transformToByteArray ===
        'function'
    ) {
      const fn = (body as { transformToByteArray: () => Promise<Uint8Array> })
        .transformToByteArray;
      return Readable.from(
        (async function* () {
          yield Buffer.from(await fn.call(body));
        })(),
      );
    }
    throw new Error('Unsupported S3 response body stream.');
  }
}
