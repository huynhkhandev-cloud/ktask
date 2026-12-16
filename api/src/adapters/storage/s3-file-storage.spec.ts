import { jest } from '@jest/globals';
import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { S3FileStorage, type S3CommandExecutor } from './s3-file-storage';

describe('S3FileStorage', () => {
  const baseConfig = {
    bucket: 'ktask-test',
    region: 'us-east-1',
    endpoint: 'http://localhost:9000',
    accessKey: 'minioadmin',
    secretKey: 'minioadmin',
    forcePathStyle: true,
    signingSecret: 'super-secret-signing-key-12345',
    defaultTtlSeconds: 600,
  };

  it('uploads, downloads, signs, verifies, and deletes objects cleanly', async () => {
    const commands: unknown[] = [];
    const client: S3CommandExecutor = {
      send: jest.fn(async (cmd: unknown) => {
        commands.push(cmd);
        if (cmd instanceof GetObjectCommand) {
          return {
            Body: Readable.from([Buffer.from('hello-s3')]),
            ContentType: 'text/plain',
          };
        }
        return {};
      }),
    };
    const storage = new S3FileStorage(baseConfig, client);

    const putRes = await storage.put({
      key: 'attachments/doc.txt',
      body: Buffer.from('hello-s3'),
      contentType: 'text/plain',
    });
    expect(putRes).toEqual({
      key: 'attachments/doc.txt',
      url: '/api/identity/files/attachments/doc.txt',
    });
    expect(commands[0]).toBeInstanceOf(PutObjectCommand);

    const streamRes = await storage.getStream('attachments/doc.txt');
    expect(streamRes?.contentType).toBe('text/plain');
    const chunks: Buffer[] = [];
    for await (const c of streamRes!.stream) {
      chunks.push(Buffer.from(c as Buffer));
    }
    expect(Buffer.concat(chunks).toString('utf8')).toBe('hello-s3');

    const signed = storage.signDownload('attachments/doc.txt', 120);
    expect(
      storage.verifyDownloadSignature(
        'attachments/doc.txt',
        signed.expiresAt,
        signed.signature,
      ),
    ).toBe(true);
    expect(
      storage.verifyDownloadSignature(
        'attachments/doc.txt',
        signed.expiresAt - 9999,
        signed.signature,
      ),
    ).toBe(false);

    await storage.delete('attachments/doc.txt');
    expect(commands[2]).toBeInstanceOf(DeleteObjectCommand);
  });

  it('returns null when object does not exist (NoSuchKey / 404)', async () => {
    const client: S3CommandExecutor = {
      send: jest.fn(async () => {
        const err = new Error('not found') as Error & { name: string };
        err.name = 'NoSuchKey';
        throw err;
      }),
    };
    const storage = new S3FileStorage(baseConfig, client);
    expect(await storage.getStream('missing/file.png')).toBeNull();
  });

  it('resolves external URLs untouched and strips path traversal', () => {
    const client: S3CommandExecutor = { send: jest.fn(async () => ({})) };
    const storage = new S3FileStorage(baseConfig, client);
    expect(storage.resolveUrl('https://cdn.example.com/a.png')).toBe(
      'https://cdn.example.com/a.png',
    );
    expect(storage.resolveUrl(null)).toBeNull();
    expect(storage.resolveUrl('../../secret/avatar.png')).toBe(
      '/api/identity/files/secret/avatar.png',
    );
  });
});
