import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import type { Env } from '../config/env';
import { ProjectGuardRegistry } from '../ports/project-guards';
import { UsageProviderRegistry } from '../ports/usage-providers';
import { COUNTER_MODEL_NAME, CounterSchema } from './counter.schema';
import { CounterService } from './counter.service';
import { UnitOfWork } from './unit-of-work';

@Global()
@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        uri: config.get('MONGO_URI', { infer: true }),
        serverSelectionTimeoutMS: 5000,
      }),
    }),
    MongooseModule.forFeature([
      { name: COUNTER_MODEL_NAME, schema: CounterSchema },
    ]),
  ],
  providers: [
    CounterService,
    UnitOfWork,
    ProjectGuardRegistry,
    UsageProviderRegistry,
  ],
  exports: [
    CounterService,
    UnitOfWork,
    ProjectGuardRegistry,
    UsageProviderRegistry,
  ],
})
export class DatabaseModule {}
