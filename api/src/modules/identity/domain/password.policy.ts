const COMMON_PASSWORDS = new Set([
  '1234567890',
  '12345678901',
  '123456789012',
  '0123456789',
  'qwertyuiop',
  'qwerty1234',
  'qwerty12345',
  'password12',
  'password123',
  'password1234',
  'password123!',
  'p@ssw0rd123',
  'passw0rd123',
  'letmein123',
  'welcome123',
  'welcome1234',
  'admin12345',
  'administrator',
  'iloveyou123',
  'football123',
  'princess123',
  'sunshine123',
  'monkey1234',
  'dragon1234',
  'baseball123',
  'superman123',
  'trustno123',
  'abc1234567',
  'abcdefghij',
  '0000000000',
  '1111111111',
  'aaaaaaaaaa',
  'changeme123',
  'defaultpass',
  'ktask12345',
  'ktaskpassword',
]);

export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;

export interface PasswordValidationResult {
  readonly valid: boolean;
  readonly reason?: string;
}

export function validateNewPassword(
  password: string,
  context?: { username?: string; email?: string },
): PasswordValidationResult {
  if (
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return {
      valid: false,
      reason: `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
    };
  }
  const normalized = password.trim().toLowerCase();
  if (COMMON_PASSWORDS.has(normalized)) {
    return {
      valid: false,
      reason: 'That password is too common. Choose a stronger password.',
    };
  }
  if (/^(.)\1+$/.test(password)) {
    return {
      valid: false,
      reason: 'Password cannot be a single repeated character.',
    };
  }
  if (
    context?.username &&
    context.username.length >= 3 &&
    normalized === context.username.toLowerCase()
  ) {
    return {
      valid: false,
      reason: 'Password cannot match your username.',
    };
  }
  if (context?.email && normalized === context.email.toLowerCase()) {
    return {
      valid: false,
      reason: 'Password cannot match your email address.',
    };
  }
  return { valid: true };
}
