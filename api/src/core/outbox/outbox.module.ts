import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OUTBOX_MODEL_NAME, OutboxMessageSchema } from './outbox.schema';
import { OutboxService } from './outbox.service';

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: OUTBOX_MODEL_NAME, schema: OutboxMessageSchema },
    ]),
  ],
  providers: [OutboxService],
  exports: [OutboxService],
})
export class OutboxModule {}
