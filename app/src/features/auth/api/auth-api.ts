import type {
  AuthActionResponse,
  AuthSessionDto,
  ChangePasswordInput,
  CompleteOAuthRegistrationInput,
  ConfirmOAuthLinkInput,
  CurrentUserResponse,
  ForgotPasswordInput,
  IdentitiesResponse,
  LoginInput,
  OAuthLinkStartResponse,
  OAuthPendingInfoResponse,
  OAuthProvider,
  RegisterInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const authKeys = {
  me: ['identity', 'me'] as const,
  providers: ['auth', 'providers'] as const,
  identities: ['auth', 'identities'] as const,
  sessions: ['auth', 'sessions'] as const,
  oauthPending: (kind: 'register' | 'link', token: string) =>
    ['auth', 'oauth-pending', kind, token] as const,
}

export const authApi = {
  me: () =>
    apiFetch<CurrentUserResponse>('/identity/me', {
      skipUnauthorizedHandler: true,
    }),

  providers: () =>
    apiFetch<{ providers: OAuthProvider[] }>('/auth/providers', {
      skipUnauthorizedHandler: true,
    }),

  register: (body: RegisterInput) =>
    apiFetch<AuthActionResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
      skipUnauthorizedHandler: true,
    }),

  login: (body: LoginInput) =>
    apiFetch<AuthActionResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
      skipUnauthorizedHandler: true,
    }),

  logout: () =>
    apiFetch<void>('/auth/logout', {
      method: 'POST',
    }),

  forgotPassword: (body: ForgotPasswordInput) =>
    apiFetch<{ accepted: true }>('/auth/password/forgot', {
      method: 'POST',
      body: JSON.stringify(body),
      skipUnauthorizedHandler: true,
    }),

  resetPassword: (body: ResetPasswordInput) =>
    apiFetch<void>('/auth/password/reset', {
      method: 'POST',
      body: JSON.stringify(body),
      skipUnauthorizedHandler: true,
    }),

  changePassword: (body: ChangePasswordInput) =>
    apiFetch<void>('/auth/password/change', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  verifyEmail: (body: VerifyEmailInput) =>
    apiFetch<{ verified: true; email: string }>('/auth/email/verify', {
      method: 'POST',
      body: JSON.stringify(body),
      skipUnauthorizedHandler: true,
    }),

  resendVerification: () =>
    apiFetch<{ accepted: true }>('/auth/email/resend-verification', {
      method: 'POST',
    }),

  listSessions: () => apiFetch<AuthSessionDto[]>('/auth/sessions'),

  revokeSession: (sessionId: string) =>
    apiFetch<void>(`/auth/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    }),

  listIdentities: () => apiFetch<IdentitiesResponse>('/auth/identities'),

  startProviderLink: (provider: OAuthProvider) =>
    apiFetch<OAuthLinkStartResponse>(`/auth/oauth/${provider}/link`, {
      method: 'POST',
    }),

  unlinkProvider: (provider: OAuthProvider) =>
    apiFetch<void>(`/auth/identities/${provider}`, {
      method: 'DELETE',
    }),

  getOAuthPending: (kind: 'register' | 'link', token: string) =>
    apiFetch<OAuthPendingInfoResponse>(
      `/auth/oauth/pending?kind=${encodeURIComponent(kind)}&token=${encodeURIComponent(token)}`,
      { skipUnauthorizedHandler: true },
    ),

  completeOAuthRegistration: (body: CompleteOAuthRegistrationInput) =>
    apiFetch<AuthActionResponse & { returnTo: string }>(
      '/auth/oauth/complete-registration',
      {
        method: 'POST',
        body: JSON.stringify(body),
        skipUnauthorizedHandler: true,
      },
    ),

  confirmOAuthLink: (body: ConfirmOAuthLinkInput) =>
    apiFetch<AuthActionResponse & { returnTo: string }>(
      '/auth/oauth/confirm-link',
      {
        method: 'POST',
        body: JSON.stringify(body),
        skipUnauthorizedHandler: true,
      },
    ),

  oauthStartUrl: (provider: OAuthProvider, returnTo?: string) => {
    const query = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''
    return `/api/auth/oauth/${provider}${query}`
  },
}
