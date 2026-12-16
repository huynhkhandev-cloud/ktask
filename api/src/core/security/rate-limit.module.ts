import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Env } from '../config/env';
import type { Principal } from './principal';

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        throttlers: [
          {
            name: 'default',
            ttl: 60_000,
            limit: 300,
          },
          {
            name: 'auth',
            ttl: config.get('AUTH_RATE_LIMIT_WINDOW_MS', { infer: true }),
            limit: config.get('AUTH_RATE_LIMIT_MAX', { infer: true }),
          },
        ],
        getTracker: (req: Record<string, unknown>) => {
          const user = req.user as Principal | undefined;
          const ip = typeof req.ip === 'string' ? req.ip : '';
          return user ? `user:${user.userId}` : `ip:${ip}`;
        },
      }),
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class RateLimitModule {}
