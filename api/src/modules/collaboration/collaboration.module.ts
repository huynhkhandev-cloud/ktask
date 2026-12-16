import { Inject, Module, type OnModuleInit } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StorageModule } from '../../adapters/storage/storage.module';
import { UsageProviderRegistry } from '../../core/ports/usage-providers';
import { IdentityModule } from '../identity';
import { ProjectsModule } from '../projects';
import { WorkItemsModule } from '../work-items';
import { WorkspacesModule } from '../workspaces';
import {
  ACTIVITY_LOG_REPOSITORY,
  ATTACHMENT_REPOSITORY,
  type AttachmentRepository,
  COMMENT_REPOSITORY,
} from './application/ports/collaboration.repositories';
import { CollaborationUseCase } from './application/use-cases/collaboration.use-case';
import { CollaborationFacade } from './collaboration.facade';
import {
  ACTIVITY_LOG_MODEL_NAME,
  ActivityLogSchema,
  ATTACHMENT_MODEL_NAME,
  AttachmentSchema,
  COMMENT_MODEL_NAME,
  CommentSchema,
} from './infrastructure/persistence/collaboration.schemas';
import {
  MongoActivityLogRepository,
  MongoAttachmentRepository,
  MongoCommentRepository,
} from './infrastructure/persistence/mongo-collaboration.repositories';
import { CollaborationController } from './presentation/http/collaboration.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: COMMENT_MODEL_NAME, schema: CommentSchema },
      { name: ACTIVITY_LOG_MODEL_NAME, schema: ActivityLogSchema },
      { name: ATTACHMENT_MODEL_NAME, schema: AttachmentSchema },
    ]),
    StorageModule,
    IdentityModule,
    WorkspacesModule,
    ProjectsModule,
    WorkItemsModule,
  ],
  controllers: [CollaborationController],
  providers: [
    { provide: COMMENT_REPOSITORY, useClass: MongoCommentRepository },
    { provide: ACTIVITY_LOG_REPOSITORY, useClass: MongoActivityLogRepository },
    { provide: ATTACHMENT_REPOSITORY, useClass: MongoAttachmentRepository },
    CollaborationUseCase,
    CollaborationFacade,
  ],
  exports: [CollaborationFacade],
})
export class CollaborationModule implements OnModuleInit {
  constructor(
    private readonly usage: UsageProviderRegistry,
    @Inject(ATTACHMENT_REPOSITORY)
    private readonly attachments: AttachmentRepository,
  ) {}

  onModuleInit(): void {
    this.usage.registerStorageBytesReader(() =>
      this.attachments.sumSizeBytes(),
    );
  }
}
