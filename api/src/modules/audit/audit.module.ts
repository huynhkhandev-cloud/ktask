import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentityModule } from '../identity';
import { ProjectsModule } from '../projects';
import { WorkItemsModule } from '../work-items';
import { AUDIT_REPOSITORY } from './application/ports/audit.repository';
import { AuditUseCase } from './application/use-cases/audit.use-case';
import {
  AUDIT_ENTRY_MODEL_NAME,
  AuditEntrySchema,
} from './infrastructure/persistence/audit.schema';
import { MongoAuditRepository } from './infrastructure/persistence/mongo-audit.repository';
import { AuditController } from './presentation/http/audit.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AUDIT_ENTRY_MODEL_NAME, schema: AuditEntrySchema },
    ]),
    IdentityModule,
    ProjectsModule,
    WorkItemsModule,
  ],
  controllers: [AuditController],
  providers: [
    { provide: AUDIT_REPOSITORY, useClass: MongoAuditRepository },
    AuditUseCase,
  ],
})
export class AuditModule {}
