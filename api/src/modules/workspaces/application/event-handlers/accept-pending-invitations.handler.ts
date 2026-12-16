import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  type EmailVerifiedEvent,
  IDENTITY_EVENTS,
  type UserSignedInEvent,
} from '../../../identity';
import { InvitationsUseCase } from '../use-cases/invitations.use-case';

@Injectable()
export class AcceptPendingInvitationsHandler {
  constructor(private readonly invitations: InvitationsUseCase) {}

  @OnEvent(IDENTITY_EVENTS.userSignedIn)
  async onUserSignedIn(event: UserSignedInEvent): Promise<void> {
    if (!event.emailVerified) return;
    await this.invitations.acceptPendingForVerifiedEmail(
      event.userId,
      event.email,
    );
  }

  @OnEvent(IDENTITY_EVENTS.emailVerified)
  async onEmailVerified(event: EmailVerifiedEvent): Promise<void> {
    await this.invitations.acceptPendingForVerifiedEmail(
      event.userId,
      event.email,
    );
  }
}
