---
title: "MCP Server Layered Architecture, Pipeline, and HTTP Transport"
domain: ai
category: "tool-use"
status: stable
last_reviewed: 2026-12-19
tags:
  - mcp
  - json-rpc
  - streamable-http
  - sse
  - architecture
  - pipeline
  - rate-limiting
applies_to:
  - "HTTP/Streamable HTTP Model Context Protocol (MCP) servers"
  - "TypeScript/Node.js API backends"
related:
  - "ai/mcp-server/references/oauth2-and-rls-sessions.md"
  - "ai/mcp-server/references/policy-and-tool-design.md"
  - "backend/references/server-sent-events-best-practices.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
intended_agents:
  - ai
  - backend
  - architecture
---

# MCP Server Layered Architecture, Pipeline, and HTTP Transport

## Purpose

Define clean module boundaries for an HTTP MCP server so adding tools stays trivial while authentication, authorization, input validation, dry-run guards, and audit logging are guaranteed identically for every tool.

## Mental Model

```mermaid
sequenceDiagram
    autonumber
    participant Client as AI Client (Claude / ChatGPT / IDE)
    participant API as HTTP Transport (/api/mcp)
    participant Auth as OAuth & Session Store
    participant Policy as Policy Engine (6 layers)
    participant Pipe as Tool Pipeline (executeTool)
    participant Domain as Domain Service + DB (RLS)
    participant Audit as Audit Log

    Client->>API: POST /api/mcp (Bearer mcp_at_...)
    API->>Auth: Verify token + active user + real DB session + role
    alt Invalid or inactive user
        API-->>Client: 401 + WWW-Authenticate (OAuth discovery)
    end
    API->>API: Per-user rate limit
    API->>Pipe: dispatch(jsonRpc, principal)
    Pipe->>Policy: decideAccess(tool, principal, cachedPolicy)
    alt Denied
        Pipe->>Audit: Log outcome="denied" (no PII)
        Pipe-->>Client: Tool error with clear denial message
    end
    Pipe->>Pipe: Extract dry_run/confirm + Zod validate args
    Pipe->>Domain: tool.handler(ctx, validInput) with user JWT (RLS)
    Domain-->>Pipe: Structured JSON result
    Pipe->>Audit: Log outcome="allowed" or "simulated" (no PII)
    Pipe-->>Client: JSON-RPC 2.0 result
```

## Nine Clean Layers

```text
Transport       /api/mcp/route.ts          JSON-RPC 2.0, SSE, HTTP 401 discovery, rate limit
Authentication  auth/mcp/*                 OAuth 2.1 (DCR, PKCE, rotating refresh), encrypted DB sessions
Principal       mcp/core/principal.ts      Active user + real role + client origin + user DB token
Registry        mcp/core/registry.ts       Unique tool names, domain grouping, startup validation
Policy          mcp/policy/*               Pure decideAccess() + short-TTL fail-closed store
Pipeline        mcp/core/execute-tool.ts   Single path: authorize -> guard -> validate -> execute -> audit
Dispatcher      mcp/core/dispatcher.ts     initialize, ping, tools/list, tools/call (tool-agnostic)
Tools           mcp/tools/<domain>/*       One small module per tool; thin adapter over domain services
Domains         domains/*                  Authoritative business rules (shared with UI/API)
```

### Key Architectural Invariants

1. **Tool-agnostic dispatcher:** `createDispatcher` never imports individual tools or domain logic; it reads everything from the `McpRegistry`.
2. **Startup uniqueness check:** `createRegistry(ALL_MCP_TOOLS)` throws immediately if two tools share the same `name`.
3. **Single execution funnel:** every `tools/call` goes through `executeTool()`. Individual tool handlers never manually check policy, strip `dry_run`/`confirm`, or write audit rows.
4. **Lazy user-scoped DB client:** `ctx.db()` instantiates the database client using the caller's real JWT only when the handler actually needs the database (read-only catalog tools need zero DB calls).
5. **Thin tool adapters:** business rules, state-machine transitions, and persistence live in shared domain services — never duplicated inside MCP handlers.

## HTTP Transport & Discovery

- **`POST /api/mcp`**:
  1. Authenticate `Authorization: Bearer <token>`. If missing/invalid/inactive, return `401` with `WWW-Authenticate: Bearer resource_metadata="<origin>/.well-known/oauth-protected-resource"`.
  2. Parse JSON-RPC 2.0 envelope (`-32700` on invalid JSON, `-32600` on invalid request).
  3. Apply per-user rate limit (`mcp:<userId>`).
  4. Dispatch to `dispatchMcpRequest(rpc, auth.principal)` and return JSON.
- **`GET /api/mcp`**:
  1. Same auth + `401` OAuth discovery + rate limit.
  2. If `Accept: text/event-stream`, return an SSE stream (`: connected\n\n`) for Streamable HTTP clients.
  3. Otherwise return JSON metadata with the filtered `tools/list` for that principal.
- **JSON-RPC methods supported by dispatcher:**
  - `initialize` -> `protocolVersion`, `capabilities: { tools: {} }`, `serverInfo`, and composed `instructions` (global rules + per-domain rules).
  - `ping` & `notifications/initialized` -> `{}`.
  - `tools/list` -> filtered via `filterAllowed(registry.all(), principal, policy)`, with `inputSchema` auto-generated from Zod + injected `dry_run`/`confirm` fields + MCP tool `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`).
  - `tools/call` -> delegates to `executeTool()`.

## Error Sanitization

Map domain errors (`ValidationError`, `NotFoundError`, `ConflictError`, `ZodError`) to clear, actionable messages for the AI model, and replace unexpected internal/SQL errors with a generic message so stack traces, SQL queries, and internal table names never leak to external clients.

See [../examples/mcp-core-skeleton.ts](../examples/mcp-core-skeleton.ts) for the complete reference implementation.
