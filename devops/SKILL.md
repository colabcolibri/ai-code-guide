---
name: devops-observability
description: Measure request cost, detect runaway writers, audit auth/identity call share, and set up lightweight operational alarms from backend logs. Use when diagnosing sudden latency or billing spikes, establishing per-user request baselines, or verifying JWT algorithm and identity-call share in production logs.
---

# DevOps & Observability

Decision router and patterns for turning structured backend logs into actionable cost, performance, and anomaly signals.

## Core Principles

1. **Measure before optimizing:** group requests by user and route to establish a real baseline before touching code or infrastructure.
2. **Watch identity-call share and signing algorithm:** logs immediately reveal whether `GET /auth/v1/user` or legacy `HS256` tokens are secretly burning latency.
3. **Catch runaway writers early:** a misbehaving autosave loop or retry storm shows up first as an abnormal per-user write spike — add a cheap server-side alarm before it hits DB limits.
4. **Never log PII:** group by hashed/opaque user IDs and route patterns, never emails, tokens, or raw request payloads.

---

## Selective Reading (Open Only What You Need)

| Problem / Operational Task | Read |
| -------------------------- | ---- |
| Per-user call grouping, baselines, JWT alg & identity-call share, runaway-writer detection, cheap alarms | [references/measuring-request-cost-from-backend-logs.md](references/measuring-request-cost-from-backend-logs.md) |
| Reducing sequential cross-region round trips once measured | [../backend/references/round-trip-budget-for-cross-region-request-paths.md](../backend/references/round-trip-budget-for-cross-region-request-paths.md) |
| Verifying asymmetric JWT signing keys in live request logs | [../security/references/supabase-jwt-signing-keys-and-local-session-verification.md](../security/references/supabase-jwt-signing-keys-and-local-session-verification.md) |

---

## Decision Matrix

| Signal in Logs | Likely Root Cause | First Action |
| -------------- | ----------------- | ------------ |
| High share of `GET /auth/v1/user` per page view | Missing local JWT verification or `HS256` fallback | Check token `alg`/`kid`; migrate to asymmetric `ES256` + `getClaims()` |
| One user generating 10x–100x normal write volume | Runaway autosave loop, infinite retry, or broken effect | Trigger cheap per-user write-rate alarm; inspect client retry/debounce |
| Sudden spike in RSC `?_rsc=` GET requests on dashboards | Viewport `<Link>` prefetching on authenticated lists | Audit link wrapper (`../frontend/references/authenticated-app-router-link-prefetch-best-practices.md`) |

---

## Workflows

### When investigating latency, DB load, or unexpected traffic
1. Pull a representative log window and group calls by `(user_id, route, method)` (`references/measuring-request-cost-from-backend-logs.md`).
2. Compute the baseline: median and p95 requests per active user session, plus identity-call share (`auth` vs `data`).
3. Inspect outliers (top 5 users by write volume) to spot runaway writers immediately.
4. Record the before/after baseline whenever shipping a performance or caching fix.

---

## Red Flags (Anti-Patterns to Catch Immediately)

- **Optimizing blind without a log baseline:** impossible to prove whether a change actually reduced round trips.
- **Checking only aggregate RPS averages:** hides a single runaway user hammering a write endpoint.
- **Logging raw Authorization headers, cookies, or user PII** into centralized log drains.

---

## Observability Checklist

- [ ] Structured logs include route, status, latency, opaque user/session ID (no PII), and token `alg`/`kid` where relevant.
- [ ] Baseline request counts per user session are recorded before and after performance changes.
- [ ] A lightweight server-side alarm flags abnormal per-user write bursts (runaway autosave or retry loops).
