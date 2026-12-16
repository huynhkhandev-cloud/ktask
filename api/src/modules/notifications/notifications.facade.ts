import { Injectable } from '@nestjs/common';
import {
  type DispatchNotificationInput,
  NotificationsUseCase,
  type SendDirectEmailInput,
} from './application/use-cases/notifications.use-case';

/** Public facade for Analytics, Metrics, Automation, Billing & Workspaces. */
@Injectable()
export class NotificationsFacade {
  constructor(private readonly useCase: NotificationsUseCase) {}

  dispatch(input: DispatchNotificationInput): Promise<void> {
    return this.useCase.dispatch(input);
  }

  sendDirectEmail(input: SendDirectEmailInput): Promise<void> {
    return this.useCase.sendDirectEmail(input);
  }
}
