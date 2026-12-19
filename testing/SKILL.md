---
name: testing-engineering
description: Verify real user flows, authenticated sessions, offline behavior, and backend contracts reliably. Use when writing end-to-end browser tests against a local stack (OTP login via local mail catcher, fetch counting, multi-device conflict simulation, offline/reload-restore) or structuring fast, deterministic test suites.
---

# Testing Engineering

Decision router and patterns for verifying authenticated flows in real browsers, counting network requests, and testing failure modes deterministically.

## Core Principles

1. **Test real boundaries when it matters:** unit tests verify pure logic (policy, schemas, merges); real-browser tests against a local stack verify auth, cookies, RLS, offline queues, and multi-device conflicts.
2. **Count requests as an assertion:** measure fetch/Auth calls during E2E flows to catch prefetch storms, N+1 loops, and silent fallback to network session checks.
3. **Avoid external SaaS in local E2E:** intercept OTP/magic-link emails through a local mail catcher (e.g., Mailpit/Inbucket) so auth tests run fast and deterministically.
4. **Test the unhappy paths:** simulate offline drops, second-device concurrent edits, and hard reloads before trusting autosave or state recovery.

---

## Selective Reading (Open Only What You Need)

| Problem / Testing Task | Read |
| ---------------------- | ---- |
| OTP login via local mail catcher, fetch counting, second-device conflicts, offline & reload-restore | [references/verifying-authenticated-flows-in-a-real-browser-against-a-local-stack.md](references/verifying-authenticated-flows-in-a-real-browser-against-a-local-stack.md) |
| 4-layer testing strategy for MCP servers (policy, pipeline, `dry_run` zero-write, OAuth/RLS) | [../ai/mcp-server/references/testing-and-anti-patterns.md](../ai/mcp-server/references/testing-and-anti-patterns.md) |

---

## Decision Matrix

| What you need to prove | Test Layer |
| ---------------------- | ---------- |
| Pure business rules, policy decisions, schema validation | Fast unit tests (zero network, < 10 ms) |
| Repository query shapes, `count: 'exact'`, error mapping | Unit/contract tests with mocked DB client |
| Auth cookies, RLS enforcement, OTP login, offline recovery, multi-device conflicts | Real-browser E2E against local stack + local mail catcher |
| Request/prefetch budgets on authenticated dashboards | Browser network listener asserting call counts per navigation |

---

## Workflows

### When verifying a critical authenticated user journey
1. Boot the local app + local Supabase/DB + local mail catcher (`references/verifying-authenticated-flows-in-a-real-browser-against-a-local-stack.md`).
2. Authenticate via real OTP/magic link fetched from the local mail catcher API — avoid bypassing cookies or middleware.
3. Attach a request counter in the browser test to assert zero unexpected Auth or RSC prefetch bursts.
4. Exercise at least one failure mode: go offline -> edit -> reload -> reconnect -> verify state synced cleanly, or mutate the same record from a second browser context to verify conflict handling.

---

## Red Flags (Anti-Patterns to Catch Immediately)

- **Mocking away Auth and RLS in every test:** hides broken cookies, missing policies, and redirect loops until production.
- **Sending real emails or hitting staging APIs from local tests:** makes suites flaky, slow, and rate-limited.
- **Testing only the happy path on autosave/forms:** misses offline drops, tab-close data loss, and concurrent-tab overwrites.
- **Ignoring network request counts:** allows prefetch storms and N+1 loops to slip into production unnoticed.

---

## Testing Review Checklist

- [ ] Pure business rules and policy functions have fast unit tests with zero network dependencies.
- [ ] Authenticated E2E flows run against a local stack + local mail catcher without touching production services.
- [ ] Critical workflows assert request budgets (no runaway loops or unexpected Auth calls).
- [ ] Offline, reload-restore, and concurrent-edit paths are exercised explicitly.
