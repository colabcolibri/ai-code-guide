---
name: backend-engineering
description: Build fast, reliable, concurrency-safe backend APIs and server-side workflows. Use when implementing caching (cache-aside or short-TTL config caches), budgeting cross-region database round trips, handling concurrent inventory reservations, implementing optimistic concurrency for autosaved records, or streaming updates with Server-Sent Events (SSE).
---

# Backend Engineering

Decision router and implementation patterns for server-side performance, caching, concurrency control, and real-time streaming.

## Core Principles

1. **Count round trips on the hot path:** sequential cross-region queries kill latency faster than CPU work — parallelize independent reads, share request-scoped state, and let RLS enforce writes.
2. **Cache deliberately, invalidate explicitly:** pick TTLs, stampede protection, and fail-closed/degraded behavior before adding any cache.
3. **Make concurrency explicit:** use atomic reservations/locks for scarce resources and version checks (optimistic concurrency) for collaborative or autosaved records.
4. **Never skip auth in config caches:** caching feature flags is safe; bypassing session or permission verification is not.

---

## Selective Reading (Open Only What You Need)

| Problem / Backend Task | Read |
| ---------------------- | ---- |
| General read caching, invalidation, TTLs, stampede prevention | [references/cache-aside-best-practices.md](references/cache-aside-best-practices.md) |
| Short-TTL in-process cache for rarely changing flags in middleware/proxies | [references/request-path-config-cache-best-practices.md](references/request-path-config-cache-best-practices.md) |
| Slow pages/actions caused by sequential cross-region DB/Auth round trips | [references/round-trip-budget-for-cross-region-request-paths.md](references/round-trip-budget-for-cross-region-request-paths.md) |
| Atomic scarce-inventory holds, expiry, idempotency, payment boundaries | [references/concurrent-inventory-reservation.md](references/concurrent-inventory-reservation.md) |
| Version-checked batch saves, per-item conflicts, user-chosen resolution | [references/optimistic-concurrency-for-autosaved-records.md](references/optimistic-concurrency-for-autosaved-records.md) |
| Server-to-client real-time streaming, EventSource, fan-out, WebSocket trade-offs | [references/server-sent-events-best-practices.md](references/server-sent-events-best-practices.md) |

---

## Decision Matrix

| Scenario | Default Recommendation |
| -------- | ---------------------- |
| Rarely changing org/system flags checked on every request | Short-TTL in-process cache (e.g. 10–60 s) with explicit invalidation; fail closed for security flags |
| Multiple independent DB queries in one request | `Promise.all` + request-scoped memoization; eliminate redundant pre-write checks already enforced by RLS |
| Two users claiming the last scarce unit concurrently | Atomic DB reservation with expiry + idempotency key (never read-then-write in app memory) |
| Two tabs/devices autosaving the same record | Optimistic concurrency (`version` / `updated_at` check) + per-item conflict response |
| One-way server push to browser (progress, feeds, live logs) | Server-Sent Events (SSE) over HTTP before reaching for WebSockets |

---

## Workflows

### When optimizing a slow API route or server action
1. Count every sequential network hop (`Auth`, `DB`, `external API`) in the request path (`references/round-trip-budget-for-cross-region-request-paths.md`).
2. Parallelize independent reads (`Promise.all`) and share request-scoped identity/config lookups.
3. Remove redundant `SELECT` permission checks before writes when DB RLS already enforces the exact same rule.
4. Add a short-TTL cache only for high-frequency, rarely changing config (`references/request-path-config-cache-best-practices.md`) or hot read keys (`references/cache-aside-best-practices.md`).

### When implementing concurrent or retried mutations
1. Decide whether the resource is **scarce/exclusive** (use atomic DB reservation with TTL — `references/concurrent-inventory-reservation.md`) or **collaborative/editable** (use optimistic version checking — `references/optimistic-concurrency-for-autosaved-records.md`).
2. Make retries idempotent: equal-value retries or repeated idempotency keys must not corrupt state or emit spurious errors.
3. Keep external payment/webhook side effects outside open DB locks.

---

## Red Flags (Anti-Patterns to Catch Immediately)

- **Read-then-write in app memory for scarce inventory:** `if (stock > 0) await decrement()` oversells under concurrency.
- **Silent last-write-wins on long forms:** overwriting a newer version saved from another tab without checking `version`.
- **Caching user-specific auth decisions in a shared process map** or failing open when a security config cache misses.
- **Unbounded sequential awaits** inside loops or middleware (cross-region latency multiplies linearly).
- **Holding DB transactions open** while awaiting slow third-party HTTP calls.

---

## Backend Review Checklist

- [ ] Hot-path endpoints have a known, minimized sequential round-trip count.
- [ ] Every cache defines TTL, invalidation path, stampede strategy, and behavior when the backing store fails.
- [ ] Mutating endpoints handle retries and concurrent writes safely (idempotency, atomic hold, or optimistic version check).
- [ ] Streaming endpoints set proper SSE headers (`text/event-stream`, `no-cache`), heartbeats, and clean disconnect teardown.
