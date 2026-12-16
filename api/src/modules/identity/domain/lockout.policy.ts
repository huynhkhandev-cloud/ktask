export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

export function isAccountLocked(
  lockedUntil: Date | null,
  now: Date,
): boolean {
  return lockedUntil !== null && lockedUntil.getTime() > now.getTime();
}

export function nextLockoutState(
  currentFailures: number,
  now: Date,
): { failedLoginAttempts: number; lockedUntil: Date | null } {
  const nextFailures = currentFailures + 1;
  if (nextFailures >= MAX_FAILED_LOGIN_ATTEMPTS) {
    return {
      failedLoginAttempts: nextFailures,
      lockedUntil: new Date(now.getTime() + LOCKOUT_DURATION_MS),
    };
  }
  return {
    failedLoginAttempts: nextFailures,
    lockedUntil: null,
  };
}
