import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  type PreviewEmailTemplateInput,
  previewEmailTemplateSchema,
  type UpdateEmailBrandingInput,
  updateEmailBrandingSchema,
  type UpdateEmailPreferencesInput,
  updateEmailPreferencesSchema,
  type UpdateEmailTemplateInput,
  updateEmailTemplateSchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { NotificationsUseCase } from '../../application/use-cases/notifications.use-case';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsUseCase) {}

  @Get()
  list(@CurrentUser() user: Principal) {
    return this.notifications.list(user.userId);
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: Principal) {
    return this.notifications.unreadCount(user.userId);
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  markRead(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.notifications.markRead(user.userId, id);
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  markAllRead(@CurrentUser() user: Principal) {
    return this.notifications.markAllRead(user.userId);
  }

  @Get('email-preferences')
  getEmailPreferences(@CurrentUser() user: Principal) {
    return this.notifications.getEmailPreferences(user.userId);
  }

  @Put('email-preferences')
  updateEmailPreferences(
    @CurrentUser() user: Principal,
    @Body({ schema: updateEmailPreferencesSchema })
    body: UpdateEmailPreferencesInput,
  ) {
    return this.notifications.updateEmailPreferences(user.userId, body);
  }

  @Get('admin/email-settings')
  getAdminEmailSettings() {
    return this.notifications.getAdminEmailSettings();
  }

  @Put('admin/email-settings/branding')
  updateEmailBranding(
    @Body({ schema: updateEmailBrandingSchema })
    body: UpdateEmailBrandingInput,
  ) {
    return this.notifications.updateEmailBranding(body);
  }

  @Put('admin/email-templates/:eventType')
  updateEmailTemplate(
    @Param('eventType') eventType: string,
    @Body({ schema: updateEmailTemplateSchema })
    body: UpdateEmailTemplateInput,
  ) {
    return this.notifications.updateEmailTemplate(eventType, body);
  }

  @Post('admin/email-templates/:eventType/reset')
  @HttpCode(HttpStatus.OK)
  resetEmailTemplate(@Param('eventType') eventType: string) {
    return this.notifications.resetEmailTemplate(eventType);
  }

  @Post('admin/email-templates/:eventType/preview')
  @HttpCode(HttpStatus.OK)
  previewEmailTemplate(
    @Param('eventType') eventType: string,
    @Body({ schema: previewEmailTemplateSchema.omit({ eventType: true }) })
    body: Omit<PreviewEmailTemplateInput, 'eventType'>,
  ) {
    return this.notifications.previewEmailTemplate({
      ...body,
      eventType,
    });
  }
}
