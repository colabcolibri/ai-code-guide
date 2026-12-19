---
name: security-engineering
description: Design and audit authentication, session management, JWT signing keys, and secure defaults. Use when deciding build-vs-buy auth, designing password/cookie/MFA/recovery flows, migrating Supabase JWT signing keys to asymmetric ES256/RS256 for local verification (`getClaims()`), or auditing session revocation trade-offs.
---

# Security Engineering

Decision router and patterns for authentication architecture, cryptographic token verification, and secure operational defaults.

## Core Principles

1. **Prefer proven auth infrastructure:** avoid rolling custom password hashing, session recovery, and MFA unless auth is your core product.
2. **Verify asymmetric JWTs locally on routine paths:** use `getClaims()` with cached JWKS public keys (ES256/RS256) to eliminate per-request Auth network round trips — and keep a strict `getUser()` path for rare, irreversible actions.
3. **Never confuse authentication with authorization:** verifying "who is this" (JWT/session) never replaces verifying "may they do this" (capabilities + RLS).
4. **Rotate keys carefully and verify in real logs:** check `alg` and `kid` in live request logs before retiring legacy symmetric secrets.

---

## Selective Reading (Open Only What You Need)

| Problem / Security Task | Read |
| ----------------------- | ---- |
| Build-vs-buy auth, passwords, sessions, cookies, MFA, recovery, abuse protection | [references/authentication-system-design-best-practices.md](references/authentication-system-design-best-practices.md) |
| Local JWT verification (`getClaims()`), ES256/RS256 rotation, strict `getUser()` path | [references/supabase-jwt-signing-keys-and-local-session-verification.md](references/supabase-jwt-signing-keys-and-local-session-verification.md) |
| OAuth 2.1 + PKCE + DCR + encrypted RLS sessions for MCP servers | [../ai/mcp-server/references/oauth2-and-rls-sessions.md](../ai/mcp-server/references/oauth2-and-rls-sessions.md) |
| Database-level multi-tenant authorization (RLS) | [../database/references/supabase-row-level-security-best-practices.md](../database/references/supabase-row-level-security-best-practices.md) |

---

## Decision Matrix

| Question | Default Recommendation |
| -------- | ---------------------- |
| Routine page/action identity lookup | Local asymmetric JWT verification (`getClaims()`) cached per request |
| Sensitive/irreversible actions (account delete, email change, final submit) | Strict network check (`getUser()`) to catch revoked sessions immediately |
| Legacy HS256 shared secret in use | Rotate signing key to ES256/RS256 first; confirm in live logs before revoking legacy secret |
| Session cookies | `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict`), short-lived access + rotating refresh |
| External AI / third-party client auth | OAuth 2.1 + PKCE (`S256`) + allowlisted redirects + rotating refresh tokens |

---

## Workflows

### When auditing or speeding up Supabase Auth verification
1. Check real backend logs for `GET /auth/v1/user` frequency and token header `alg`/`kid` (`references/supabase-jwt-signing-keys-and-local-session-verification.md`).
2. Confirm the project's **current** signing key is asymmetric (`ES256`/`RS256`); with `HS256`, `getClaims()` silently falls back to a network `getUser()` call.
3. Split helpers into `readAuth()` (local `getClaims()`, request-cached) and `readAuthStrict()` (`getUser()` for rare irreversible actions).
4. Keep the request proxy/middleware responsible only for refreshing near-expiry cookies — never as the sole authorization gate.

### When designing a new authentication flow
1. Start with [references/authentication-system-design-best-practices.md](references/authentication-system-design-best-practices.md) to settle build-vs-buy, session storage, MFA, account recovery, and rate limiting.
2. Separate identity verification from capability/RLS authorization at every layer.

---

## Red Flags (Anti-Patterns to Catch Immediately)

- **Calling `getUser()` in proxy + layout + page + every action** on cross-region stacks (~200 ms × N per click).
- **Assuming `getClaims()` is local without checking `alg` in logs:** `HS256` tokens silently fall back to the network.
- **Revoking the legacy HS256 secret immediately after rotation** before verifying no edge function, worker, or old token still depends on it.
- **Committing secrets or private keys (`.jwk`, `.pem`, `.env`)** or storing plaintext refresh tokens in the database.
- **Using `service_role` in user-facing request paths** instead of user-scoped JWTs + RLS.

---

## Security Review Checklist

- [ ] No secrets, private keys (`.jwk`, `.pem`), or `.env` files are committed to version control.
- [ ] Real request logs confirm asymmetric `alg` (`ES256`/`RS256`) when relying on local JWT verification.
- [ ] Sensitive actions verify live session revocation (`getUser()`) rather than trusting only token expiry.
- [ ] Authorization is enforced server-side and at the database layer (RLS), never only in UI components.
- [ ] Rate limiting protects login, OTP, token exchange, and public API endpoints.
