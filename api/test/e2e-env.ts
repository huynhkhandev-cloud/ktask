import { tmpdir } from 'node:os';
import { join } from 'node:path';

const workerId = process.env.JEST_WORKER_ID ?? '1';
const baseUri =
  process.env.MONGO_URI_TEST ??
  'mongodb://localhost:27019/ktask_test_app?directConnection=true';

// Isolate each Jest worker in its own database so parallel e2e suites never collide.
const parsed = new URL(baseUri);
parsed.pathname = `${parsed.pathname || '/ktask_test_app'}_w${workerId}`;

// Runs before test modules load: configuration is validated at import time.
process.env.MONGO_URI = parsed.toString();
process.env.APP_BASE_URL = 'http://localhost:5180';
// Tests run deterministically without external SMTP, Redis, S3, or LLM from api/.env.
process.env.SMTP_HOST = '';
process.env.REDIS_URL = '';
process.env.S3_BUCKET = '';
process.env.LLM_API_KEY = '';
process.env.MAX_OWNED_WORKSPACES = '3';
process.env.SESSION_COOKIE_SECURE = 'false';
process.env.PLATFORM_ADMIN_EMAILS = 'admin@ktask.test';
process.env.AUTH_RATE_LIMIT_MAX = '1000';
process.env.LOCAL_STORAGE_DIR = join(
  tmpdir(),
  `ktask-e2e-uploads-w${workerId}`,
);
