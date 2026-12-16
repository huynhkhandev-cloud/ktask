import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { uuidv7 } from 'uuidv7';
import { COUNTER_MODEL_NAME, type CounterDocument } from './counter.schema';

@Injectable()
export class CounterService {
  constructor(
    @InjectModel(COUNTER_MODEL_NAME)
    private readonly model: Model<CounterDocument>,
  ) {}

  /** Atomically increments and returns the next 1-based sequence number for `(workspace, scope, projectId)`. */
  async next(scope: string, projectId: string): Promise<number> {
    const updated = await this.model
      .findOneAndUpdate(
        { scope, project_id: projectId },
        { $inc: { value: 1 } },
        { returnDocument: 'after' },
      )
      .lean<CounterDocument>()
      .exec();
    if (updated) return updated.value;

    try {
      const created = await this.model.create({
        _id: uuidv7(),
        scope,
        project_id: projectId,
        value: 1,
      });
      return created.value;
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        const retried = await this.model
          .findOneAndUpdate(
            { scope, project_id: projectId },
            { $inc: { value: 1 } },
            { returnDocument: 'after' },
          )
          .lean<CounterDocument>()
          .exec();
        if (retried) return retried.value;
      }
      throw error;
    }
  }
}
