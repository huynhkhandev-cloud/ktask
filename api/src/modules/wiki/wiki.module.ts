import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProjectsModule } from '../projects';
import { WIKI_REPOSITORY } from './application/ports/wiki.repository';
import { WikiUseCase } from './application/use-cases/wiki.use-case';
import { MongoWikiRepository } from './infrastructure/persistence/mongo-wiki.repository';
import {
  WIKI_PAGE_MODEL_NAME,
  WikiPageSchema,
} from './infrastructure/persistence/wiki.schema';
import { WikiController } from './presentation/http/wiki.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: WIKI_PAGE_MODEL_NAME, schema: WikiPageSchema },
    ]),
    ProjectsModule,
  ],
  controllers: [WikiController],
  providers: [
    { provide: WIKI_REPOSITORY, useClass: MongoWikiRepository },
    WikiUseCase,
  ],
  exports: [WikiUseCase],
})
export class WikiModule {}
