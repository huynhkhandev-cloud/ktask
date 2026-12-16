export type JobHandler = (payload: Record<string, unknown>) => Promise<void>;

export interface EnqueueJobOptions {
  readonly jobId?: string;
  readonly delayMs?: number;
  readonly attempts?: number;
}

export interface JobQueue {
  registerProcessor(queue: string, topic: string, handler: JobHandler): void;
  enqueue(
    queue: string,
    topic: string,
    payload: Record<string, unknown>,
    options?: EnqueueJobOptions,
  ): Promise<void>;
}

export const JOB_QUEUE = Symbol('JobQueue');
