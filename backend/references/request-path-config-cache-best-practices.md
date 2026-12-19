---
title: "Request-Path Config Cache Best Practices"
domain: backend
category: "caching"
status: stable
last_reviewed: 2026-09-22
tags:
  - caching
  - middleware
  - nextjs
  - performance
  - feature-flags
  - stale-cache
applies_to:
  - "HTTP middleware and edge/auth gates"
  - "rarely changing feature flags"
  - "Node process memory"
  - "authenticated SSR request paths"
related:
  - "frontend/references/authenticated-app-router-link-prefetch-best-practices.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
  - code-review-reference
intended_agents:
  - backend
  - architecture
  - code-review
---

# Request-Path Config Cache Best Practices

## Purpose

Use this reference when every authenticated HTTP request reads a **rarely changing** configuration row (feature flag, onboarding gate, maintenance mode) from the database. Combined with App Router RSC prefetch, that read is multiplied by every in-viewport link. Even after prefetch is fixed, each click still should not pay a full config query if the value changes minutes apart, not milliseconds.

Do not use this pattern for per-user authorization facts that must be fresh and signed (session, roles in the token). Those belong in the verified session, not in a process cache of “who is this user.”

## Decision Summary

| Data | Store | Freshness |
| ---- | ----- | --------- |
| Session / user id | Auth `getUser()` or equivalent | Every request (library contract) |
| Role and onboarding claims already in a signed token | Token claims | Token lifetime / reissue |
| Tenant-wide boolean flag | Process memory, short TTL | Seconds to about a minute |
| Per-user profile completeness if not in the token | DB fallback for legacy tokens only | Request (legacy path) |

Default recommendation: cache **global, low-cardinality, slowly changing** flags in the process with a short TTL. Invalidate on write in the same replica. Accept up to TTL delay across other replicas.

## When To Use

Use a process cache when:

- the value is the same for all (or almost all) requests: “is onboarding enforced?”, “is signup open?”;
- middleware or the auth gate reads it on every protected path;
- a missed update for 30–60 seconds is acceptable;
- you already verified the user on each request and must not skip that.

Avoid process cache when:

- the value is per-user and security-sensitive (ban status used to block access **now**);
- you need strong consistency the moment an admin toggles the flag, on all instances;
- the cache key space is unbounded (do not cache arbitrary URL results in middleware);
- you are tempted to skip session verification “because we cached the user.”

## Recommended Practice

1. Keep session verification on every request if the auth SDK requires it.
2. Extract flag reads into one function used by middleware and login bounce.
3. Cache successful reads only. Do not cache transport errors as “feature off” forever.
4. Export a `reset*` for tests and for the admin write path on the same process.
5. Document TTL so operators know why a toggle is not instant on every replica.
6. Prefer token claims for per-user gates so middleware does not query `profiles` on every GET when the token is current.

## Implementation Pattern

```ts
const FLAG_TTL_MS = 45_000

let cache: { value: boolean; expiresAt: number } | null = null

export function resetFeatureFlagCache() {
  cache = null
}

export async function readSignupOpenFlag(db: FlagReader): Promise<boolean> {
  const now = Date.now()
  if (cache && cache.expiresAt > now) {
    return cache.value
  }

  const result = await db.readSignupOpen()
  if (!result.ok) {
    return result.fallback
  }

  cache = { value: result.value, expiresAt: now + FLAG_TTL_MS }
  return result.value
}
```

After a successful admin update of that flag, call `resetFeatureFlagCache()` so the writer’s replica is fresh immediately.

## Validation

- Two consecutive middleware-equivalent calls in tests hit the DB once inside the TTL.
- After TTL, the second value is read again.
- A failed read is not reused on the next call.
- Toggling the flag in the same process updates the next read after reset.
- Security: a user who must complete onboarding still redirects when the flag is on and claims say incomplete.

## Anti-Patterns

| Anti-pattern | Problem | Alternative |
| ------------ | ------- | ----------- |
| Config query in every middleware invocation | N × RSC × users | TTL cache + claims |
| Caching `getUser()` results across requests | Stale or confused identity | Follow the auth SDK |
| Caching errors as false | Flag stuck off during outages | Retry next request |
| Redis for a single boolean on one Node | Operational cost | Process memory first |
| Infinite TTL | Admin toggle never applies | Short TTL + reset on write |

## Checklist

- [ ] The cached value is global (or similarly coarse), not a per-user ACL.
- [ ] Session verification still runs per request.
- [ ] TTL is documented and short.
- [ ] Failures are not cached.
- [ ] Writes in-process invalidate the cache.
- [ ] Tests cover hit, expiry, and failed read.

## References

- [Next.js: Caching](https://nextjs.org/docs/app/building-your-application/caching) — distinguish Full Route Cache from your own process memo of a flag.
- Auth provider docs for “get user on every request” (do not skip).

## Source Inspiration

This guide was inspired by:

- An authenticated dashboard whose middleware loaded a tenant-wide onboarding flag from Postgres on every protected GET. Combined with viewport RSC prefetch, the flag query ran tens of times per page view. A 45s in-process cache (no cache on error; reset on admin write) kept the gate intact and removed the extra row read from the hot path.
