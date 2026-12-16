import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../core/config/env';
import { FILE_STORAGE, type FileStorage } from '../../core/ports/file-storage';
import { LocalFileStorage } from './local-file-storage';
import { S3FileStorage } from './s3-file-storage';

@Global()
@Module({
  providers: [
    LocalFileStorage,
    {
      provide: FILE_STORAGE,
      inject: [ConfigService, LocalFileStorage],
      useFactory: (
        config: ConfigService<Env, true>,
        local: LocalFileStorage,
      ): FileStorage => {
        const bucket = config.get('S3_BUCKET', { infer: true });
        if (!bucket) return local;
        return new S3FileStorage({
          bucket,
          region: config.get('S3_REGION', { infer: true }),
          endpoint: config.get('S3_ENDPOINT', { infer: true }),
          accessKey: config.get('S3_ACCESS_KEY', { infer: true }),
          secretKey: config.get('S3_SECRET_KEY', { infer: true }),
          forcePathStyle: config.get('S3_FORCE_PATH_STYLE', { infer: true }),
          signingSecret: config.get('SIGNED_URL_SECRET', { infer: true }),
          defaultTtlSeconds: config.get('SIGNED_URL_TTL_SECONDS', {
            infer: true,
          }),
        });
      },
    },
  ],
  exports: [FILE_STORAGE, LocalFileStorage],
})
export class StorageModule {}
