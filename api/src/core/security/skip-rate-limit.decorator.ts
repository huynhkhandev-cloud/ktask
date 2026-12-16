import { SkipThrottle } from '@nestjs/throttler';

/**
 * Exempts a controller or route from every named throttler in
 * `RateLimitModule` (`default` and `auth`). A bare `@SkipThrottle()` only
 * skips `default`, while `auth` still applies to every route, so use this.
 * Keep the keys in step with the throttler names in `rate-limit.module.ts`.
 */
export const SkipRateLimit = (): ClassDecorator & MethodDecorator =>
  SkipThrottle({ default: true, auth: true });
