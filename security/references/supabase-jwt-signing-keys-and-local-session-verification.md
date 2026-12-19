---
title: "Supabase JWT Signing Keys and Local Session Verification"
domain: security
category: "authentication"
status: stable
last_reviewed: 2026-11-12
tags:
  - supabase
  - jwt
  - es256
  - jwks
  - getclaims
  - session-verification
  - performance
applies_to:
  - "Supabase Auth"
  - "server-rendered apps (Next.js proxy, Server Components, Server Actions)"
  - "any backend that verifies Supabase access tokens"
related:
  - "security/references/authentication-system-design-best-practices.md"
  - "database/references/supabase-row-level-security-best-practices.md"
  - "backend/references/round-trip-budget-for-cross-region-request-paths.md"
  - "devops/references/measuring-request-cost-from-backend-logs.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
  - troubleshooting-reference
intended_agents:
  - security
  - backend
  - devops
---

# Supabase JWT Signing Keys and Local Session Verification

## Purpose

Use this reference when a server-rendered app talks to Supabase Auth over the network on almost every request. A common setup validates the session in the request proxy, again in the page, and again in each Server Action. Each check calls the Auth API. With the database in another region, that is roughly 200 ms per check, several times per navigation.

The fix is to verify the access token **locally** with a public key. That only works if the project signs tokens with an **asymmetric** key. A project can look migrated and still sign every token with the legacy shared secret. This guide covers how to check, how to rotate safely, and how to keep a strict path for sensitive actions.

## Decision Summary

| Question | Default recommendation |
| -------- | ---------------------- |
| How should pages and actions identify the user? | Verify the JWT locally (`getClaims()`), not with a network call per request |
| What signs tokens? | An asymmetric key (ES256 or RS256) as the *current* signing key |
| Is the legacy shared secret (HS256) acceptable? | Only for backward compatibility; with it, local verification silently falls back to the network |
| How do I know what signs my tokens? | Read `alg` and `kid` from real request logs, not from the JWKS endpoint |
| Which actions still need a network check? | Rare, irreversible, or account-level ones: final submissions, email change, organization creation |
| Should the proxy verify the session? | Yes, but only to refresh the cookie when the token is near expiry |
| Can I revoke the legacy secret right after rotating? | No. Plan it separately; other components usually depend on it |

## When To Use

Use this when:

- request logs show many `GET /auth/v1/user` calls per page view or per saved form;
- the app and the Supabase project are in different regions;
- you are adopting Supabase JWT signing keys, or you are not sure whether you already have;
- you need to explain why `getClaims()` did not make the app faster.

Do not use local verification as the only check for actions where a revoked session must stop working immediately.

## Mental Model

```mermaid
flowchart TD
    A[Request with access token] --> B{Token header alg}
    B -->|ES256 / RS256 with kid| C[Verify signature with cached JWKS public key]
    B -->|HS256 legacy secret| D[getClaims falls back to getUser]
    C --> E[Claims trusted locally, 0 network calls]
    D --> F[Auth API call, ~1 round trip]
    E --> G[Database enforces access with RLS using the same token]
    F --> G
```

Two facts matter:

1. `getClaims()` decodes the token, checks expiry, and verifies the signature against the project's public keys. It does not ask the Auth server whether the session was revoked.
2. With a symmetric (`HS256`) token, the library cannot verify locally without the secret, so it calls `getUser()` instead. The code keeps working. It just does not get faster. This is the failure mode to watch for.

The database layer is independent: PostgREST validates the same token on every query, and RLS decides what the caller can read or write. Local verification in the app only replaces the identity lookup.

## Recommended Practice

- Use two helpers with different guarantees:
  - a default reader based on `getClaims()` for pages, layouts, and routine actions;
  - a strict reader based on `getUser()` for rare sensitive actions.
- Make the proxy only refresh the cookie. It should not be the place that decides access.
- Keep authorization where it is enforced by data: RLS. The app-level session check answers "who is this", not "may they do this".
- Cache the identity result per request (for example with React `cache`) so layout, page, and helpers share one read.
- Treat revocation latency as an explicit trade-off: a session revoked elsewhere is accepted until its token expires (default 1 hour).

## Implementation Pattern

```ts
import { cache } from 'react'

export type SessionUser = { id: string; email: string | undefined }

// Routine reads: verifies signature + expiry locally when keys are asymmetric.
export const readAuth = cache(async () => {
  const supabase = await createServerClient()
  const { data, error } = await supabase.auth.getClaims()
  const claims = data?.claims
  const user: SessionUser | null =
    !error && claims?.sub
      ? { id: claims.sub, email: typeof claims.email === 'string' ? claims.email : undefined }
      : null
  return { supabase, user }
})

// Rare, sensitive actions: asks the Auth server (catches revoked sessions).
export const readAuthStrict = cache(async () => {
  const supabase = await createServerClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  const session: SessionUser | null =
    !error && user ? { id: user.id, email: user.email } : null
  return { supabase, user: session }
})
```

Proxy:

```ts
// Refreshes the session cookie. getClaims only goes to the network to refresh.
await supabase.auth.getClaims()
```

### Safe rotation to an asymmetric key

Based on the Supabase signing keys flow (check the current docs before acting):

1. **Migrate** the legacy secret in the dashboard (JWT Signing Keys). This imports the legacy secret as a key and creates an asymmetric key in **standby**. Nothing changes for users.
2. **Find components that depend on the legacy secret** before rotating:
   - code that verifies tokens with the shared secret (`jose`, `jsonwebtoken`);
   - code that **mints** its own tokens with the shared secret (for example impersonation or service-to-service);
   - Edge Functions with "Verify JWT" enabled;
   - the legacy `anon` and `service_role` API keys, which are JWTs signed by the legacy secret.
3. **Rotate keys.** New tokens are signed with the new key. Non-expired tokens stay valid, so no one is signed out. The legacy key becomes *previously used*, still trusted.
4. **Do not revoke the legacy key yet.** Revoke only after all of these hold: API keys moved to the new publishable/secret keys, custom minting moved to an asymmetric key you control, and at least the token lifetime plus 15 minutes has passed.
5. Rollback is available in the dashboard: a previously used key can be moved back to standby and rotated to again.

```mermaid
stateDiagram-v2
    [*] --> LegacyCurrent
    LegacyCurrent --> LegacyCurrent_AsymStandby: Migrate secret
    LegacyCurrent_AsymStandby --> AsymCurrent_LegacyPrevious: Rotate keys
    AsymCurrent_LegacyPrevious --> AsymCurrent_LegacyRevoked: Revoke legacy (after dependencies move)
    AsymCurrent_LegacyPrevious --> LegacyCurrent_AsymStandby: Roll back
```

## Validation

1. **Confirm what signs real tokens.** Query request logs for the token algorithm and key id. Expect `ES256` after rotation:

   ```sql
   select log_attributes['request.sb.jwt.authorization.payload.algorithm'] as alg,
          log_attributes['request.sb.jwt.authorization.payload.key_id']    as kid,
          count() as n
   from logs
   where source = 'edge_logs'
     and log_attributes['request.sb.jwt.authorization.payload.role'] = 'authenticated'
   group by alg, kid
   ```

2. **Measure the Auth calls.** Count `GET /auth/v1/user` per 5 or 10 minutes before and after. In one production measurement it was about 40% of a user's calls before, and about 95% lower after rotation.
3. **Expect a ramp, not a step.** Old tokens keep their old algorithm until they renew (up to the token lifetime). A fresh login gets the new key immediately and is the fastest way to test.
4. **Prove local verification offline.** In a script, generate an ES256 key pair, sign a token with a `kid`, and call `getClaims(token, { jwks: { keys: [publicJwk] } })` against an unreachable URL. A valid token is accepted in milliseconds. A tampered token returns "Invalid JWT signature". An expired token returns "JWT has expired".
5. **Check for errors after rotating.** Compare 5xx and 401/403 counts for a few minutes before and after.

## Anti-Patterns

- Concluding the project is on asymmetric keys because the JWKS endpoint lists one. A **standby** key is published before it signs anything.
- Switching to `getClaims()` and not measuring. With legacy tokens it silently calls `getUser()`.
- Using local verification for irreversible actions where a revoked session must be refused immediately.
- Revoking the legacy secret right after rotating, which breaks legacy API keys and any code that signs or verifies with the shared secret.
- Putting access decisions in the proxy instead of RLS and per-action checks.
- Calling the Auth API in the proxy, in the layout, in the page, and in each helper. Share one cached read per request.

## Checklist

- [ ] Request logs show `ES256` (or `RS256`) as the algorithm of current tokens.
- [ ] Default session reads use `getClaims()`; sensitive actions use `getUser()`.
- [ ] The proxy refreshes the cookie and does not make access decisions.
- [ ] Identity is read once per request and shared (request-scoped cache).
- [ ] The list of components depending on the legacy secret is written down.
- [ ] The legacy secret is not revoked until API keys and custom minting have moved.
- [ ] A test proves valid, tampered, and expired tokens are handled without network.
- [ ] `GET /auth/v1/user` volume was compared before and after.
- [ ] The accepted revocation delay (token lifetime) is documented.

## References

- [Supabase: JWT Signing Keys](https://supabase.com/docs/guides/auth/signing-keys)
- [Supabase: JWTs](https://supabase.com/docs/guides/auth/jwts)
- [Supabase: `auth.getClaims()`](https://supabase.com/docs/reference/javascript/auth-getclaims)
- [Supabase: API keys](https://supabase.com/docs/guides/api/api-keys)
- [RFC 7519: JSON Web Token](https://www.rfc-editor.org/rfc/rfc7519)

## Source Inspiration

This guide was inspired by:

- A production measurement of a server-rendered portal where the first switch to `getClaims()` produced no gain: request logs showed every token was `HS256`, so the library fell back to the network. The asymmetric key existed only as a standby key in the JWKS. After rotating, Auth calls dropped by about 95% and no errors appeared.

## Local Notes

- The only code that minted tokens with the legacy secret was an internal staff tool that impersonates a user to apply RLS. It is why the legacy key stays *previously used* and is not revoked yet.
- The hosting runtime sat in a different region from the database, which is why each Auth call cost about 200 ms.
