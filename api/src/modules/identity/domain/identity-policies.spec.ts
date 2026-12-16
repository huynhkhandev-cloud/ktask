import {
  isAccountLocked,
  MAX_FAILED_LOGIN_ATTEMPTS,
  nextLockoutState,
} from './lockout.policy';
import { validateNewPassword } from './password.policy';
import { sanitizeReturnTo } from './redirect.policy';
import { computeIsPlatformAdmin } from './user.entity';

describe('identity domain policies', () => {
  describe('validateNewPassword', () => {
    it('accepts a strong password', () => {
      expect(
        validateNewPassword('Sailing-River-482!', {
          username: 'alice',
          email: 'alice@example.com',
        }),
      ).toEqual({ valid: true });
    });

    it('rejects short, common, repeated, and matching-identifier passwords', () => {
      expect(validateNewPassword('short').valid).toBe(false);
      expect(validateNewPassword('password123').valid).toBe(false);
      expect(validateNewPassword('zzzzzzzzzz').valid).toBe(false);
      expect(
        validateNewPassword('alice.developer', {
          username: 'alice.developer',
        }).valid,
      ).toBe(false);
      expect(
        validateNewPassword('alice@example.com', {
          email: 'alice@example.com',
        }).valid,
      ).toBe(false);
    });
  });

  describe('sanitizeReturnTo', () => {
    it('allows relative paths and rejects open redirects', () => {
      expect(sanitizeReturnTo('/projects/123?tab=board')).toBe(
        '/projects/123?tab=board',
      );
      expect(sanitizeReturnTo('https://evil.example/steal')).toBe('/dashboard');
      expect(sanitizeReturnTo('//evil.example/steal')).toBe('/dashboard');
      expect(sanitizeReturnTo('/\\evil.example')).toBe('/dashboard');
      expect(sanitizeReturnTo(undefined, '/settings')).toBe('/settings');
    });
  });

  describe('lockout policy', () => {
    it('locks after MAX_FAILED_LOGIN_ATTEMPTS', () => {
      const now = new Date('2026-12-10T10:00:00.000Z');
      const before = nextLockoutState(MAX_FAILED_LOGIN_ATTEMPTS - 2, now);
      expect(before.lockedUntil).toBeNull();
      const locked = nextLockoutState(MAX_FAILED_LOGIN_ATTEMPTS - 1, now);
      expect(locked.lockedUntil).not.toBeNull();
      expect(isAccountLocked(locked.lockedUntil, now)).toBe(true);
      expect(
        isAccountLocked(
          locked.lockedUntil,
          new Date(locked.lockedUntil!.getTime() + 1),
        ),
      ).toBe(false);
    });
  });

  describe('computeIsPlatformAdmin', () => {
    it('requires a verified email for PLATFORM_ADMIN_EMAILS', () => {
      expect(
        computeIsPlatformAdmin(
          {
            systemRole: 'User',
            email: 'admin@ktask.io',
            emailVerifiedAt: null,
          },
          ['admin@ktask.io'],
        ),
      ).toBe(false);
      expect(
        computeIsPlatformAdmin(
          {
            systemRole: 'User',
            email: 'admin@ktask.io',
            emailVerifiedAt: new Date(),
          },
          ['admin@ktask.io'],
        ),
      ).toBe(true);
      expect(
        computeIsPlatformAdmin(
          {
            systemRole: 'SystemAdmin',
            email: 'other@ktask.io',
            emailVerifiedAt: null,
          },
          [],
        ),
      ).toBe(true);
    });
  });
});
