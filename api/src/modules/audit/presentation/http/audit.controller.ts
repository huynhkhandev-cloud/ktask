import { Controller, Get, Param, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  type ListAuditQuery,
  listAuditQuerySchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { AuditUseCase } from '../../application/use-cases/audit.use-case';

@Controller()
export class AuditController {
  constructor(private readonly audit: AuditUseCase) {}

  @Get('work-items/:workItemId/audit')
  listWorkItemAudit(
    @CurrentUser() user: Principal,
    @Param('workItemId') workItemId: string,
    @Query({ schema: listAuditQuerySchema }) query: ListAuditQuery,
  ) {
    return this.audit.listWorkItemAudit(
      user.userId,
      workItemId,
      query.skip,
      query.take,
    );
  }

  @Get('projects/:projectId/audit')
  listProjectAudit(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Query({ schema: listAuditQuerySchema }) query: ListAuditQuery,
  ) {
    return this.audit.listProjectAudit(
      user.userId,
      projectId,
      query.skip,
      query.take,
    );
  }
}
