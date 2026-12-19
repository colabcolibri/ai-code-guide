---
title: "MCP Six-Layer Access Policy, Tool Design, and Auditability"
domain: ai
category: "tool-use"
status: stable
last_reviewed: 2026-12-19
tags:
  - mcp
  - authorization
  - dry-run
  - audit-logging
  - guardrails
  - tool-design
applies_to:
  - "Multi-role MCP servers exposing read, write, and destructive tools"
related:
  - "ai/mcp-server/references/architecture-and-pipeline.md"
  - "backend/references/request-path-config-cache-best-practices.md"
  - "safety/references/software-failure-prevention-and-safe-operation.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
  - code-review-reference
intended_agents:
  - ai
  - security
  - backend
---

# MCP Six-Layer Access Policy, Tool Design, and Auditability

## Purpose

Ensure AI assistants can only see and invoke operations explicitly permitted for the user's role and client app, protect mutations with simulation and confirmation gates, and leave a clean, zero-PII audit trail.

## Six-Layer Deny-by-Default Policy

Every `tools/list` filter and every `tools/call` execution runs the same pure `decideAccess(tool, principal, config)` function. **All six layers must allow:**

```mermaid
flowchart LR
    A[1. Global kill switch] --> B[2. Per-tool toggle]
    B --> C[3. Role x Domain x Action]
    C --> D[4. Client-origin ceiling]
    D --> E[5. App capability]
    E --> F[6. Database RLS as user]
```

| Layer | Storage | Default | Purpose |
| ----- | ------- | ------- | ------- |
| 1. Global switch | `app_config.mcp_enabled` | `false` | Instant incident kill switch |
| 2. Per-tool toggle | `mcp_tool_config` | enabled unless row `enabled=false` | Disable a single buggy or risky tool without deploy |
| 3. Role × Domain × Action | `mcp_policy_role` | empty (deny all) | Independent `read`, `upsert`, `delete` per role & domain |
| 4. Client-origin ceiling | `mcp_policy_origin` (`domain` or `*`) | absent (no cap) | Limit what a specific AI app (e.g. ChatGPT vs Claude) can do |
| 5. App capability | Code capability catalog | checked if tool declares `capability` | Guarantees parity with UI permissions |
| 6. Database RLS | Postgres policies on user JWT | always enforced | Final data-layer boundary |

### Fail-Closed Short-TTL Policy Cache

- Cache policy rows in process memory for a short TTL (e.g., **10 seconds**) and expose `invalidatePolicyCache()` for immediate admin updates.
- On **any** database read error or exception, return `EMPTY_POLICY` (`enabled: false`) so transient failures never fail open.
- Ignore unknown domain or action strings during deserialization (deny by default).

## Tool Design Rules

1. **Action taxonomy:** classify every tool as exactly one of `read`, `upsert`, or `delete`. Keep `delete` disabled by default in initial migrations.
2. **Risk tiers:** `low`, `medium`, `high`.
   - `high` risk tools (publishing, cancelling, resetting submissions, deleting drafts) **require `confirm=true`** unless `dry_run=true`.
   - Auto-inject `dry_run` and `confirm` into the tool's JSON Schema in `buildInputSchema()` and strip them before Zod input parsing in `executeTool()`.
3. **Universal `dry_run=true` on writes:**
   - Run all input validation, normalization, uniqueness checks, existence checks, and patch merges before branching on `if (ctx.dryRun)`.
   - Return a clear structured preview (`{ dry_run: true, action, ... }`) with **zero database writes** and **zero side effects** (no revision logs, no emails, no webhooks).
4. **Explicit `reason` on writes:** require a short non-empty `reason` string on write tools so every mutation explains *why* it happened in the audit log.
5. **Closed-catalog discovery:** for domains with controlled lists (categories, enums, statuses, slugs), expose a read-only `*_catalog` tool and tell the model in `initialize.instructions` to read it before writing. Reject unknown values with a clear validation error.
6. **Accurate database-side counts:** never fetch rows and count `.length` in memory over a paginated PostgREST/REST API (which silently truncates at `max_rows`, e.g., 1,000). Use parallel `select('id', { count: 'exact', head: true })` per status under the same user RLS.
7. **Tool annotations:** emit `readOnlyHint: tool.action === 'read'`, `destructiveHint: tool.action === 'delete'`, and `idempotentHint: tool.action === 'read'` in `tools/list`.

## Audit Logging & Admin Control Plane

- **Audit every call** into an append-only `security_audit_events` table:
  - `actor_id`, `action: 'mcp.tool.call'`, `resource_type`, `resource_id`, and metadata `{ tool, domain, action, outcome: 'allowed' | 'denied' | 'error' | 'simulated', role, client_id, reason }`.
  - **Zero PII in metadata:** never log raw request arguments, emails, phone numbers, or document numbers.
- **Audit policy changes** separately (`mcp.policy.update`).
- **Isolate the control plane:** the MCP server must **never** expose tools that modify its own policy. Policy management lives strictly in an admin-only UI with 6 sections: Overview, Permissions (Role × Domain × Action), Client Origins, Tools, Active Connections (with revoke), and Activity Log.
