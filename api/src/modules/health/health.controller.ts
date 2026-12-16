import { Controller, Get, Res } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { InjectConnection } from '@nestjs/mongoose';
import { SkipRateLimit } from '../../core/security/skip-rate-limit.decorator';
import type { Health } from '@ktask/contracts';
import type { Response } from 'express';
import { type Connection, ConnectionStates } from 'mongoose';

@Public()
@SkipRateLimit()
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get()
  async check(@Res({ passthrough: true }) response: Response): Promise<Health> {
    const isUp = await this.ping();
    response.status(isUp ? 200 : 503);
    return { status: isUp ? 'ok' : 'degraded', database: isUp ? 'up' : 'down' };
  }

  private async ping(): Promise<boolean> {
    if (this.connection.readyState !== ConnectionStates.connected) return false;
    try {
      await this.connection.db?.admin().ping();
      return true;
    } catch {
      return false;
    }
  }
}
