---
title: "OAuth 2.1, Dynamic Client Registration, and Encrypted RLS Sessions for MCP"
domain: ai
category: "tool-use"
status: stable
last_reviewed: 2026-12-19
tags:
  - mcp
  - oauth2
  - pkce
  - dcr
  - rls
  - aes-256-gcm
  - session-management
applies_to:
  - "Remote HTTP MCP servers connected to Claude, ChatGPT, or IDE clients"
  - "Multi-user backends with Postgres Row Level Security"
related:
  - "security/references/authentication-system-design-best-practices.md"
  - "security/references/supabase-jwt-signing-keys-and-local-session-verification.md"
  - "database/references/supabase-row-level-security-best-practices.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
intended_agents:
  - security
  - backend
  - ai
---

# OAuth 2.1, Dynamic Client Registration, and Encrypted RLS Sessions for MCP

## Purpose

Authenticate remote AI clients cleanly without static API keys, shared machine accounts, or hand-forged database JWTs, while guaranteeing that every database query runs under the authenticated human user's real Row Level Security (RLS).

## OAuth 2.1 Endpoints Required by Remote MCP Clients

| Endpoint | Standard | Responsibility |
| -------- | -------- | -------------- |
| `GET /.well-known/oauth-protected-resource` | RFC 9728 | Declares resource URL and points to the authorization server |
| `GET /.well-known/oauth-authorization-server` | RFC 8414 | Publishes `authorization_endpoint`, `token_endpoint`, `registration_endpoint`, `code_challenge_methods_supported: ["S256"]` |
| `POST /api/mcp/oauth/register` | RFC 7591 | Dynamic Client Registration (DCR); **must strictly allowlist redirect URIs** |
| `GET /api/mcp/oauth/authorize` | OAuth 2.1 | Verifies user login in browser, confirms active membership, renders explicit consent screen |
| `POST /api/mcp/oauth/token` | OAuth 2.1 | Exchanges `authorization_code` + PKCE `S256` verifier or rotates `refresh_token` |

### Redirect URI Allowlist & Client Origin Derivation

- Never allow arbitrary redirect URIs during DCR. Maintain an explicit allowlist (e.g., `claude.ai`, `claude.com`, `chatgpt.com/connector*`, `localhost` for local IDE/CLI).
- Derive a normalized **`client_origin`** label (e.g., `claude`, `chatgpt`, `cursor`, `local`) from the validated redirect URI and persist it with the client record. Use `client_origin` — never `client_id` — for access ceilings.

## Token Lifecycle & Replay Protection

- **Access token (`mcp_at_...`)**: short-lived (1 hour), signed with a dedicated secret (`MCP_OAUTH_SECRET` >= 32 chars, no weak fallback in production), carrying `sub` (user ID), `cid` (client ID), and `exp`.
- **Refresh token (`mcp_rt_...`)**: 30-day TTL; store **only the SHA-256 hash** in the database.
- **Rotation + reuse detection**: every refresh issues a new refresh token and marks the previous one as spent. If a spent refresh token is presented again, **revoke the entire token family** immediately (indicates token theft).
- **Active-user check**: both `authenticateMcpBearer` and refresh reject deactivated or removed team members immediately.

## Real Database Session Bridge (Encrypted + Lease-Protected)

Avoid minting custom database JWTs with a legacy shared secret: that breaks asymmetric JWKS rotation and ignores Auth revocation. Instead, bridge the MCP token to a **real IdP/Auth session** per `(user_id, client_id)`:

```mermaid
flowchart TD
    A[getUserDbToken userId, clientId] --> B{Fresh in-memory cache?}
    B -->|Yes| C[Return cached access token, 0 DB calls]
    B -->|No| D[Read encrypted row from mcp_auth_sessions]
    D -->|No row| E[Open new Auth session -> encrypt AES-256-GCM -> upsert]
    D -->|Row fresh| F[Decrypt access token -> cache -> return]
    D -->|Near expiry| G[Claim DB refresh lease atomic UPDATE]
    G -->|Lease acquired| H[Decrypt refresh -> rotate with Auth -> encrypt & save -> release lease]
    G -->|Another instance holds lease| I[Wait briefly & re-read row until deadline]
```

### Implementation Rules

1. **Encryption at rest:** encrypt both `access_token` and `refresh_token` with **AES-256-GCM** (random IV per write, auth tag verified on decrypt, key derived from `MCP_OAUTH_SECRET`). Restrict the table so only `service_role` can read/write it.
2. **Distributed refresh lease:** rotating refresh tokens fail if two server instances refresh concurrently. Acquire a short lease (e.g., 15 s) with a conditional `UPDATE ... WHERE refresh_lease_until IS NULL OR refresh_lease_until < now()` before calling the Auth refresh endpoint; other instances wait and read the refreshed token.
3. **Graceful recovery:** if the upstream Auth refresh token is rejected (expired or rotated out-of-band), transparently open a fresh Auth session for the already-verified active user and persist it.
4. **Clean revocation:** when an admin disconnects a client session, delete the OAuth refresh token family, delete the `mcp_auth_sessions` row, and call the Auth server to close the upstream session.
