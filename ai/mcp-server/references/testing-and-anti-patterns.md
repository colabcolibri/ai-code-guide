---
title: "MCP Server Testing Strategy, Anti-Patterns, and Review Checklist"
domain: ai
category: "tool-use"
status: stable
last_reviewed: 2026-12-19
tags:
  - mcp
  - testing
  - anti-patterns
  - security
  - checklist
applies_to:
  - "HTTP/Streamable HTTP MCP servers"
related:
  - "ai/mcp-server/references/architecture-and-pipeline.md"
  - "ai/mcp-server/references/oauth2-and-rls-sessions.md"
  - "ai/mcp-server/references/policy-and-tool-design.md"
  - "testing/references/verifying-authenticated-flows-in-a-real-browser-against-a-local-stack.md"
intended_use:
  - human-reference
  - agent-reference
  - code-review-reference
intended_agents:
  - testing
  - code-review
  - security
  - ai
---

# MCP Server Testing Strategy, Anti-Patterns, and Review Checklist

## Four-Layer Validation Strategy

### 1. Pure Policy Tests (`decide.test.ts`, `policy-store.test.ts`)
- `enabled: false` denies every tool regardless of role.
- A disabled tool denies only that tool.
- Each role receives only configured `domain × action` pairs; missing rows deny.
- Client-origin ceiling overrides role permissions; domain-specific origin rules override `*` wildcard.
- Missing capability denies even when role and origin allow.
- `policy-store` returns `EMPTY_POLICY` (fail closed) on any database error or thrown exception.

### 2. Pipeline & Dispatcher Tests (`execute-tool.test.ts`, `dispatcher.test.ts`, `registry.test.ts`)
- `createRegistry` throws on duplicate tool names.
- `tools/list` returns only tools allowed by `decideAccess()`, with `dry_run` and `confirm` injected into `inputSchema` only when applicable.
- `risk: 'high'` without `confirm=true` returns an error and never invokes `handler`.
- `dry_run=true` passes `ctx.dryRun === true` and audits `outcome: 'simulated'`.
- `dry_run=true` on a tool with `supportsDryRun` falsy returns an error without calling `handler`.
- Denied calls audit `outcome: 'denied'` without calling `handler`.
- Thrown errors audit `outcome: 'error'` and return sanitized messages (no stack traces or SQL leaks).

### 3. Per-Tool Contract & `dry_run` Zero-Write Tests
- Every write tool declares `supportsDryRun: true` and exposes `dry_run` in `buildInputSchema(tool)`.
- Calling each write tool with `dry_run=true` asserts **zero calls** to persistence/repository write methods and revision loggers, while still validating input and checking duplicates/existence.
- Aggregation/funnel read tools prove DB-side `head: true, count: 'exact'` (never truncating at 1,000 rows) and fail completely if any count query errors.

### 4. Auth & RLS Integration Tests (Against Local DB / Auth)
- Unauthenticated `GET/POST /api/mcp` returns `401` with `WWW-Authenticate` pointing to `/.well-known/oauth-protected-resource`.
- DCR rejects redirect URIs outside the allowlist.
- OAuth token exchange rejects mismatched PKCE `S256` verifier.
- Replaying a rotated refresh token revokes the entire token family.
- Concurrent `getUserDbToken()` calls acquire the DB lease and refresh upstream Auth only once.
- Revoking a connection deletes the encrypted DB session and blocks subsequent calls.
- Deactivated users fail authentication immediately.

---

## Production Anti-Patterns

| Anti-Pattern | Failure Mode | Fix |
| ------------ | ------------ | --- |
| **Shared service-role / machine API key** | Collapses all users into one superuser; bypasses RLS; destroys audit attribution | OAuth 2.1 per human user + real RLS DB session |
| **Unfiltered `tools/list`** | Wastes context tokens, confuses models into calling forbidden tools, leaks internal surface | Filter `tools/list` through `decideAccess()` |
| **Fail-open policy cache** | Transient DB hiccup turns into full authorization bypass | Return `EMPTY_POLICY` (`enabled: false`) on any error |
| **Ceilings keyed by `client_id`** | DCR lets clients register a new `client_id` and escape limits | Key ceilings by validated **client origin** (from redirect URI) |
| **Hand-forged DB JWTs** | Ignores Auth revocation; breaks asymmetric JWKS rotation | Store real Auth session encrypted with AES-256-GCM + DB lease |
| **Self-modifiable MCP policy** | Prompt-injected model enables `delete` or widens its own ceiling | Manage policy exclusively in human admin UI |
| **In-memory row counting over REST** | Silently caps counts at `max_rows` (e.g. 1,000) without error | Use DB-side `COUNT(*)` (`head: true, count: 'exact'`) |
| **Duplicating business logic in tools** | Drift between UI and MCP validations/side effects | Keep tools thin; call shared domain services |
| **Logging raw tool arguments** | Leaks PII (emails, tax IDs, personal data) into audit tables | Log only resource IDs, operation names, and structured metadata |

---

## Pre-Ship Review Checklist

- [ ] `GET` and `POST /api/mcp` without valid Bearer return `401` + `WWW-Authenticate` OAuth discovery header.
- [ ] DCR strictly allowlists redirect URIs; PKCE `S256` is enforced; refresh tokens are hashed, rotated, and family-revoked on reuse.
- [ ] Every request resolves an active user, real platform role, and real user-scoped DB session (RLS enforced).
- [ ] Policy store fails closed (`EMPTY_POLICY`) on read errors and uses a short TTL cache.
- [ ] `tools/list` and `tools/call` share the exact same `decideAccess()` function.
- [ ] Client ceilings are keyed by **client origin**, not `client_id`.
- [ ] Every write tool supports `dry_run=true` with zero side effects and requires a `reason`.
- [ ] Every `high`-risk tool requires `confirm=true` (unless `dry_run=true`), and `delete` starts disabled.
- [ ] Every `tools/call` (allowed, denied, simulated, error) writes a zero-PII audit entry.
- [ ] Per-user rate limiting protects `POST` and `GET /api/mcp`.
- [ ] Unit tests cover policy, pipeline, dispatcher, registry uniqueness, and `dry_run` zero-write guarantees.
