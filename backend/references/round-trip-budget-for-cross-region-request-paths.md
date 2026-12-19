---
title: "Round-Trip Budget for Cross-Region Request Paths"
domain: backend
category: "latency"
status: stable
last_reviewed: 2026-11-12
tags:
  - round-trips
  - latency
  - supabase
  - postgresql
  - nextjs
  - request-scoped-cache
  - rls
  - performance
applies_to:
  - "server-rendered apps calling a hosted database or REST API"
  - "app runtime and database in different regions"
  - "Next.js Server Components and Server Actions"
related:
  - "security/references/supabase-jwt-signing-keys-and-local-session-verification.md"
  - "backend/references/request-path-config-cache-best-practices.md"
  - "backend/references/cache-aside-best-practices.md"
  - "frontend/references/authenticated-app-router-link-prefetch-best-practices.md"
  - "database/references/supabase-row-level-security-best-practices.md"
  - "devops/references/measuring-request-cost-from-backend-logs.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
  - code-review-reference
  - troubleshooting-reference
intended_agents:
  - backend
  - database
  - architecture
  - code-review
---

# Round-Trip Budget for Cross-Region Request Paths

## Purpose

Use this reference when a page or action feels slow even though every query is fast. When the app runtime and the database sit in different regions, each call pays a fixed network cost, often 150 to 250 ms. Latency is then roughly **(number of sequential round trips) x (round-trip time)**. A route that looks fine locally can chain seven calls and take two seconds in production.

The practice is to set a **budget** for sequential round trips per page and per action, count what the code really does, and remove calls that do not earn their place.

## Decision Summary

| Question | Default recommendation |
| -------- | ---------------------- |
| What do we optimize first? | The number of **sequential** calls, then the total |
| Reasonable budget | Pages: at most 3 sequential. Routine writes: 2 to 3 calls in total |
| Independent reads | Start them together (`Promise.all`) |
| Same data needed by several helpers | One read per request, shared through a request-scoped cache |
| Authorization on write paths | Let RLS decide; do not repeat the same checks in code |
| Reference data that rarely changes | Cache across requests with a short TTL or on-demand invalidation |
| Hidden or optional UI (chat history, panels) | Load when the user opens it, not on every page |
| Many small writes | Batch them into one call |

## When To Use

- production TTFB is much worse than local;
- logs show 10 or more database calls per navigation or per save;
- several layers (proxy, layout, page, action) each verify session or membership;
- a "simple" action performs lookups only to validate what the database would reject anyway.

Skip it when the runtime is in the same region as the data and calls are single-digit milliseconds. There the cost is query time, not round trips.

## Mental Model

```mermaid
sequenceDiagram
    participant App as App runtime
    participant DB as Database / API
    Note over App,DB: Before: 7 sequential calls x ~200 ms = ~1.4 s
    App->>DB: 1 verify session
    App->>DB: 2 read membership
    App->>DB: 3 read record
    App->>DB: 4 read assignment
    App->>DB: 5 read project
    App->>DB: 6 read answers
    App->>DB: 7 read catalog
    Note over App,DB: After: 3 stages, parallel inside each
    App->>DB: stage 1: session + membership (parallel)
    App->>DB: stage 2: record + answers + assignment + flag (parallel)
    App-->>App: catalog from cache
```

Two things multiply cost: **depth** (calls that wait for each other) and **repetition** (the same check made by proxy, layout, page, and helper).

## Recommended Practice

1. **Inventory first.** For one real navigation and one real save, list every call from backend logs. Group by endpoint. This gives the "before" number.
2. **Remove duplicate checks.** Layouts do not re-render on sibling navigations, so each page may need its own check. That is fine if the check is cheap and shared (see request-scoped cache).
3. **Share one read per request.** If session verification and "which organization is this user in" both need membership rows, read them once and let both helpers consume the result.
4. **Parallelize independent reads.** Anything that needs only an id you already have can start immediately.
5. **Use RLS as the single enforcement point on writes.** If policies already require membership, an open window, and a draft state, a pre-flight check in code costs round trips and adds nothing. Keep one read only when you need data from it (for example the record's version).
6. **Cache immutable or slow-changing reference data** (a published catalog, feature flags) across requests, and validate against the cache.
7. **Batch writes** and coalesce rapid edits (see the autosave guide).
8. **Make secondary UI lazy.** A hidden assistant panel should not call the server on every page.
9. **Re-measure.** Compare calls per action before and after, from the same log source.

## Implementation Pattern

Share one request-scoped read between two helpers:

```ts
import { cache } from 'react'

// One parallel read per request: role + memberships.
export const readContext = cache(async () => {
  const { supabase, user } = await readAuth()
  if (!user) return null
  const [role, memberships] = await Promise.all([
    supabase.rpc('get_my_role'),
    supabase.from('memberships').select('org_id, status').eq('profile_id', user.id),
  ])
  return { supabase, user, role, memberships }
})

export const resolveAccess = cache(async () => {
  const ctx = await readContext()
  // ...derive access from ctx.role and ctx.memberships
})

export const resolveMember = cache(async () => {
  const ctx = await readContext() // no second query
  const approved = ctx?.memberships.data?.find((m) => m.status === 'approved')
  return approved ? { userId: ctx!.user.id, orgId: approved.org_id } : null
})
```

Start independent loads together and compute the decision locally:

```ts
const [record, answers, assignments, windowOpen] = await Promise.all([
  getRecord(recordId),
  loadAnswers(recordId),
  listAssignments(orgId),
  readGlobalFlag(),
])
const allowed = canFill(record, assignments, windowOpen) // pure function, no I/O
const catalog = await loadCachedCatalog(record.catalogVersionId) // cache hit, usually 0 calls
```

Write path with RLS as the authority, one read and one write:

```ts
const [record, current] = await Promise.all([
  db.from('records').select('catalog_version_id, status').eq('id', id).maybeSingle(),
  db.from('answers').select('question_id, value, updated_at').eq('record_id', id).in('question_id', ids),
])
// validate against the cached catalog, then:
await db.from('answers').upsert(rows, { onConflict: 'record_id,question_id' })
// RLS rejects the write if the caller is not a member or the record is closed.
```

## Validation

- Count calls per action from the logs, before and after. In one measurement a save went from 11 calls to 3, and a page navigation from about 14 calls to 0 (client-side switching) or about 4 (server render).
- Check the depth, not only the total: sequential stages multiply by the round-trip time.
- Verify security did not move: negative tests for another tenant, a closed record, and a signed-out caller must still be rejected by RLS.
- Run the flow in a real browser with request counting (see the testing guide).

## Anti-Patterns

- Verifying session in proxy, layout, page, and helper, each with a network call.
- Reading the same rows twice in one request because two helpers do not share a cache.
- Pre-flight "can this user do this?" queries before a write that RLS already enforces.
- Awaiting independent reads one after another.
- Eager fetch for UI the user has not opened.
- One write per keystroke or per item instead of a batch.
- Optimizing query plans when the problem is network depth.

## Checklist

- [ ] The route or action has a written round-trip budget.
- [ ] An inventory of real calls exists (from logs, not from reading code).
- [ ] No two helpers read the same data in one request.
- [ ] Independent reads run in parallel.
- [ ] Write paths rely on RLS and do at most one read that is actually used.
- [ ] Reference data is cached and validated against the cache.
- [ ] Optional UI loads on demand.
- [ ] Before/after numbers are recorded, and security tests still pass.

## References

- [Next.js: Caching](https://nextjs.org/docs/app/building-your-application/caching)
- [React: `cache`](https://react.dev/reference/react/cache)
- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Source Inspiration

This guide was inspired by:

- A production investigation of a slow multi-step form: logs showed about 11 calls per save and about 14 per page navigation at roughly 220 ms each, with 40% of all calls being identity lookups. Removing duplicate checks, sharing one membership read, parallelizing independent reads, and leaning on RLS brought a save to 3 calls and made in-route navigation free.

## Local Notes

- The runtime and the database were on different continents, so the budget mattered more than query tuning. Moving them closer would help every call, but fewer calls helps regardless of region.
