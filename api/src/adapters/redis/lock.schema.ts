import { Schema } from 'mongoose';

export const JOB_LOCK_MODEL_NAME = 'JobLock';

export interface JobLockDocument {
  _id: string;
  owner: string;
  expires_at: Date;
}

export const JobLockSchema = new Schema<JobLockDocument>(
  {
    _id: { type: String, required: true },
    owner: { type: String, required: true },
    expires_at: { type: Date, required: true },
  },
  { collection: 'job_locks', versionKey: false },
);

JobLockSchema.index(
  { expires_at: 1 },
  { expireAfterSeconds: 3600, name: 'ttl_job_locks_expires' },
);
