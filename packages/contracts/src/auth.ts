import { z } from 'zod';

export const OAUTH_PROVIDERS = ['google', 'github', 'kauth'] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];
export const OAUTH_PROVIDER_LABELS: Record<OAuthProvider, string> = {
  google: 'Google',
  github: 'GitHub',
  kauth: 'KAuth',
};
export const oauthProviderSchema = z.enum(OAUTH_PROVIDERS);

export const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'anonymous',
  'api',
  'app',
  'assets',
  'auth',
  'billing',
  'dashboard',
  'goals',
  'guest',
  'guide',
  'health',
  'help',
  'identity',
  'invite',
  'ktask',
  'login',
  'logout',
  'mcp',
  'me',
  'null',
  'oauth',
  'owner',
  'performances',
  'platform',
  'profile',
  'project',
  'projects',
  'public',
  'register',
  'reports',
  'reset',
  'root',
  'security',
  'settings',
  'static',
  'support',
  'system',
  'teams',
  'undefined',
  'user',
  'users',
  'verify',
  'workspace',
  'workspaces',
]);

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username must be between 3 and 32 characters.')
  .max(32, 'Username must be between 3 and 32 characters.')
  .regex(
    /^[a-z0-9._-]+$/,
    'Username may only contain letters, numbers, dots, underscores and hyphens.',
  )
  .refine((value) => !RESERVED_USERNAMES.has(value), 'That username is reserved.');

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(320, 'Email must be at most 320 characters.')
  .pipe(z.email('Enter a valid email address.'));

export const passwordSchema = z
  .string()
  .min(10, 'Password must be between 10 and 128 characters.')
  .max(128, 'Password must be between 10 and 128 characters.');

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Display name is required.')
  .max(200, 'Display name must be at most 200 characters.');

export const registerSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  displayName: displayNameSchema,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Username or email is required.').max(320),
  password: z.string().min(1, 'Password is required.').max(4096),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, 'Reset token is required.'),
  password: passwordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z.object({
  current: z.string().min(1).max(4096).optional(),
  next: passwordSchema,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(1, 'Verification token is required.'),
});
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const completeOAuthRegistrationSchema = z.object({
  token: z.string().trim().min(1, 'Registration token is required.'),
  username: usernameSchema,
  displayName: displayNameSchema.optional(),
});
export type CompleteOAuthRegistrationInput = z.infer<
  typeof completeOAuthRegistrationSchema
>;

export const confirmOAuthLinkSchema = z.object({
  token: z.string().trim().min(1, 'Link token is required.'),
  password: z.string().min(1, 'Password is required.').max(4096),
});
export type ConfirmOAuthLinkInput = z.infer<typeof confirmOAuthLinkSchema>;

export const oauthStartQuerySchema = z.object({
  returnTo: z.string().optional(),
});

export interface LinkedIdentityDto {
  provider: OAuthProvider;
  email: string | null;
  linkedAt: string;
}

export interface IdentitiesResponse {
  hasPassword: boolean;
  identities: LinkedIdentityDto[];
  availableProviders: OAuthProvider[];
}

export interface AuthSessionDto {
  id: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface AuthActionResponse {
  userId: string;
  username: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}

export interface OAuthLinkStartResponse {
  url: string;
}

export interface OAuthPendingInfoResponse {
  provider: OAuthProvider;
  email: string | null;
  suggestedDisplayName: string | null;
}
