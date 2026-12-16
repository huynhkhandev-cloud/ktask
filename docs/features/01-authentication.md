# F01. Authentication

## Scope

Register, sign in with username (or email) + password, sign in or link with Google and GitHub, email verification, password reset, session management, sign out.

## Data

`users`, `user_identities`, `sessions`, `auth_tokens` (see [database](../02-database.md)).

Rules: `username` 3-32 characters `[a-z0-9._-]`, stored lower-case, unique, reserved words blocked. `email` unique, lower-case. Password 10-128 characters, checked against a common-password list. `password_hash` may be empty for provider-only accounts.

## API (`/api/auth`)

| Method | Path | Body | Behaviour |
|--------|------|------|-----------|
| POST | /register | username, email, displayName, password | Create user, send verification, start session |
| POST | /login | identifier, password | Username or email |
| POST | /logout | - | Revoke current session |
| GET | /oauth/:provider | returnTo | Start flow (state, PKCE, nonce) |
| GET | /oauth/:provider/callback | - | Sign in, link or register |
| POST | /oauth/:provider/link | - | Start linking while signed in |
| DELETE | /identities/:provider | - | Unlink |
| GET | /identities | - | Linked providers |
| POST | /password/forgot | email | Always 202 |
| POST | /password/reset | token, password | Consume token, revoke all sessions |
| POST | /password/change | current, next | Revoke other sessions |
| POST | /email/verify | token | Mark verified |
| GET / DELETE | /sessions, /sessions/:id | - | List and revoke devices |

## Business rules

- Failed sign-in always says "Invalid username or password." Rate limit by IP and identifier; temporary lock after repeated failures.
- Provider callback: (1) identity known -> sign in; (2) else a user with the same **verified** email on both sides -> link only after proving control (password sign-in or email link); (3) else new account, user picks a username.
- Never link on an unverified provider email. GitHub: read verified primary email from the emails API.
- Cannot unlink the last sign-in method.
- Inactive user (`is_active = false`) cannot sign in.
- After sign-in, accept any valid pending invitation for the verified email (F02).
- `returnTo` must be a relative path (no open redirect).
- Session: opaque random token, only the hash stored, cookie `__Host-sid` HttpOnly, Secure, SameSite=Lax; idle 7 days, absolute 30 days. CSRF protection on all state changes.
- Platform admins come from `PLATFORM_ADMIN_EMAILS`, only for verified emails.

## Backend

`modules/identity`: entities `User`, `ExternalIdentity`; ports `UserRepository`, `PasswordHasher`, `SessionStore`, `TokenStore`, `OidcProvider`; use cases `Register`, `SignIn`, `SignOut`, `HandleProviderCallback`, `LinkProvider`, `UnlinkProvider`, `RequestPasswordReset`, `ResetPassword`, `ChangePassword`, `VerifyEmail`. Use `@nestjs/authentication` for session and provider flows; implement its stores on MongoDB. Its documentation describes email sign-in, so username lookup lives in our own credentials service.

## Frontend

`features/auth`: pages Login (identifier, password, "Continue with Google/GitHub"), Register, Forgot, Reset, Verify, Choose username. `useSession()` reads `/api/identity/me`. Settings -> Profile -> "Sign-in methods": link/unlink, change password, active sessions.
States: field errors, locked account, provider cancelled, email already used.

## Tests

Registration uniqueness; wrong password and unknown user give identical responses; linking attack with unverified email fails; reset token single use and expiry; CSRF rejection; session revocation; e2e register -> verify -> login -> logout.
