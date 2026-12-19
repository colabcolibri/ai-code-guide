---
name: mcp-server-engineering
description: Design, build, secure, and review production HTTP/Streamable HTTP Model Context Protocol (MCP) servers. Use when creating MCP tools, configuring OAuth 2.1 + PKCE + DCR for AI clients (Claude, ChatGPT, IDEs), designing multi-layer deny-by-default access policies, bridging real user RLS database sessions, adding dry_run/confirm guardrails, or auditing an existing MCP implementation.
---

# MCP Server Engineering

Practical, project-agnostic playbook for building and reviewing **production Model Context Protocol (MCP) servers** over HTTP/Streamable HTTP.

## Core Philosophy

1. **No shared machine superuser:** the MCP server acts as the **authenticated human user** with their real platform role, capabilities, and database Row Level Security (RLS).
2. **Deny by default, fail closed:** every tool call and `tools/list` response passes through a 6-layer policy; if config storage fails, deny everything.
3. **Single execution pipeline:** transport, auth, policy, `dry_run`/`confirm` guards, Zod validation, and zero-PII audit live in the core — individual tools are thin adapters over domain services.
4. **Safe writes by construction:** every write tool supports `dry_run=true`, requires a `reason`, and high-impact actions require `confirm=true`. `delete` starts disabled everywhere.

---

## Selective Reading (Open Only What You Need)

| Task / Question | Read |
| --------------- | ---- |
| Layered architecture, JSON-RPC dispatcher, `executeTool` pipeline, Streamable HTTP & rate limiting | [references/architecture-and-pipeline.md](references/architecture-and-pipeline.md) |
| OAuth 2.1, `.well-known` discovery, DCR redirect allowlist, PKCE S256, rotating refresh, encrypted RLS DB sessions & refresh leases | [references/oauth2-and-rls-sessions.md](references/oauth2-and-rls-sessions.md) |
| 6-layer policy engine, client-origin ceilings, `dry_run`/`confirm`, closed catalogs, DB-side counts, zero-PII audit & admin UI | [references/policy-and-tool-design.md](references/policy-and-tool-design.md) |
| 4-layer test strategy (policy, pipeline, `dry_run` zero-write, OAuth/RLS integration) & 9 production anti-patterns | [references/testing-and-anti-patterns.md](references/testing-and-anti-patterns.md) |
| Copy-pasteable TypeScript core (`defineTool`, `decideAccess`, `executeTool`, `createDispatcher`, sample tool, HTTP route) | [examples/mcp-core-skeleton.ts](examples/mcp-core-skeleton.ts) |

---

## Decision Matrix

| Decision | Default Recommendation |
| -------- | ---------------------- |
| Transport for remote AI clients | JSON-RPC 2.0 on `POST /api/mcp` + Streamable HTTP/SSE on `GET /api/mcp` + `401 WWW-Authenticate` discovery |
| Local dev-only single-user tool | `stdio` transport (skip OAuth/HTTP complexity) |
| Client authentication | OAuth 2.1 + PKCE (`S256`) + DCR (allowlisted redirects) + 1 h access token + 30 d rotating refresh |
| Database authorization | Real per-user/per-client Auth session encrypted with AES-256-GCM + DB refresh lease + Postgres RLS |
| Limiting specific AI apps (Claude vs ChatGPT vs IDE) | Ceiling keyed by **client origin** (from OAuth redirect URI), never by `client_id` |
| Tool discovery (`tools/list`) | Filter through `decideAccess()` so models only see tools they are allowed to call |
| Write safety | `supportsDryRun: true` + `reason` on every write; `confirm=true` on `risk: 'high'`; `delete` off by default |
| Aggregations / counts | Always `COUNT(*)` (`head: true, count: 'exact'`) in the database — never count fetched rows in memory |

---

## Workflow: Building or Extending an MCP Server

### When designing a new MCP server
1. Read [references/architecture-and-pipeline.md](references/architecture-and-pipeline.md) and copy the core pattern from [examples/mcp-core-skeleton.ts](examples/mcp-core-skeleton.ts).
2. Wire OAuth 2.1 + encrypted DB sessions following [references/oauth2-and-rls-sessions.md](references/oauth2-and-rls-sessions.md).
3. Implement the 6-layer policy store (fail closed, 10 s TTL) and admin control plane from [references/policy-and-tool-design.md](references/policy-and-tool-design.md).

### When adding a new tool
1. Create `mcp/tools/<domain>/<tool-name>.ts` using `defineTool({ name, title, description, domain, action, risk, capability?, supportsDryRun?, input, handler, audit? })`.
2. Reuse the existing domain service — never duplicate validation or business rules inside the MCP handler.
3. For any write tool: set `supportsDryRun: true`, validate inputs and preconditions before checking `if (ctx.dryRun)`, and return a structured preview with zero DB writes.
4. Register the tool in `mcp/tools/<domain>/index.ts` and add unit tests proving `dry_run=true` performs zero writes.

### When auditing an existing MCP server
Run through the checklist and anti-patterns in [references/testing-and-anti-patterns.md](references/testing-and-anti-patterns.md). Flag immediately if you find: shared service-role credentials, unfiltered `tools/list`, fail-open policy cache, `client_id`-based ceilings, hand-forged DB JWTs, missing `dry_run`, or in-memory row counting over paginated APIs.
