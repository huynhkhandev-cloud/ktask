import type { Readable } from 'node:stream';

export interface PutFileInput {
  readonly key: string;
  readonly body: Buffer;
  readonly contentType: string;
}

export interface StoredFile {
  readonly key: string;
  readonly url: string;
}

export interface StoredFileStream {
  readonly stream: Readable;
  readonly contentType: string;
}

export interface SignedUrlParams {
  readonly expiresAt: number;
  readonly signature: string;
}

export interface FileStorage {
  put(input: PutFileInput): Promise<StoredFile>;
  delete(key: string): Promise<void>;
  getStream(key: string): Promise<StoredFileStream | null>;
  resolveUrl(key: string | null | undefined): string | null;
  signDownload(key: string, ttlSeconds?: number): SignedUrlParams;
  verifyDownloadSignature(
    key: string,
    expiresAt: number,
    signature: string,
  ): boolean;
}

export const FILE_STORAGE = Symbol('FileStorage');
