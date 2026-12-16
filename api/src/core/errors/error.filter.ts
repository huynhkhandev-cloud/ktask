import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { getRequestId } from '../context/request-context';
import { toErrorResponse } from './to-error-response';

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const { status, body } = toErrorResponse(exception);
    if (status >= 500) {
      const detail =
        exception instanceof Error ? exception.stack : String(exception);
      this.logger.error(`[${getRequestId() ?? '-'}] ${detail}`);
    }
    host.switchToHttp().getResponse<Response>().status(status).json(body);
  }
}
