# AI Code Guide — Engineering Knowledge Base & Agent Skills Library

![AI Code Guide source anatomy](assets/ai-code-guide-source-anatomy.png)

Practical, project-agnostic programming references and progressive-disclosure **Agent Skills** for humans (Obsidian/Markdown) and AI coding agents (Antigravity, Codex, Claude Code, Cursor).

## Purpose

This repository stores durable engineering practices — recommended decisions, trade-offs, implementation patterns, validation steps, and anti-patterns — organized as **modular Skills + References**:

- Each domain (or major topic such as `ai/mcp-server`) has a lightweight **`SKILL.md`** that acts as a decision router, checklist, and selective-reading index.
- Deep guides live under **`references/`** (and optional copy-pasteable **`examples/`**) so both humans and agents load only what they need without blowing up context windows.
- Reusable UI/feature packages live under [`templates/`](templates/README.md).
- All domain skills are symlinked in `.agents/skills/` for automatic agent discovery.

## Skills Index

| Skill | Entry Point | References | Focus |
| ----- | ----------- | :--------: | ----- |
| `mcp-server-engineering` | [ai/mcp-server/SKILL.md](ai/mcp-server/SKILL.md) | 4 + example | Production HTTP MCP servers: OAuth 2.1 + PKCE + DCR, encrypted RLS sessions, 6-layer deny-by-default policy, `dry_run`/`confirm`, audit, testing |
| `system-architecture` | [architecture/SKILL.md](architecture/SKILL.md) | 11 | Bounded contexts & DDD, Transactional Outbox, Orchestration/Choreography & Sagas, Event Sourcing, CQRS, Event-Driven, Horizontal Scaling, URL Shortener, Resumable Storage, Scoreboard, Video Platform |
| `backend-engineering` | [backend/SKILL.md](backend/SKILL.md) | 6 | Cache-aside, request-path config cache, cross-region round-trip budgets, inventory reservation, optimistic concurrency, SSE |
| `database-engineering` | [database/SKILL.md](database/SKILL.md) | 4 | Database selection by access pattern, PostgreSQL FTS/`pg_trgm`, Supabase RLS, horizontal sharding |
| `frontend-nextjs` | [frontend/SKILL.md](frontend/SKILL.md) | 4 | Next.js App Router server-first, authenticated link prefetch, client-side wizard navigation, resilient autosave queues |
| `security-engineering` | [security/SKILL.md](security/SKILL.md) | 2 | Authentication system design, Supabase asymmetric JWT signing keys & local `getClaims()` verification |
| `testing-engineering` | [testing/SKILL.md](testing/SKILL.md) | 1 | Real-browser local-stack E2E (OTP mail catcher, fetch counting, multi-device conflicts, offline & reload-restore) |
| `devops-observability` | [devops/SKILL.md](devops/SKILL.md) | 1 | Measuring request cost from backend logs, baselines, JWT alg & identity share, runaway-writer alarms |
| `software-safety` | [safety/SKILL.md](safety/SKILL.md) | 1 | Independent safeguards, fail-safe defaults, staged rollout, failure prevention |
| `software-craft` | [general/SKILL.md](general/SKILL.md) | 6 | SOLID as constraints, Object Calisthenics, design pattern selection, YAGNI, integer money arithmetic |

Helper authoring skills in `.agents/skills/`:
- [`programming-practice-writer`](.agents/skills/programming-practice-writer/SKILL.md) — create new references and domain skills consistently.
- [`component-template-packager`](.agents/skills/component-template-packager/SKILL.md) — package reusable component templates under [`templates/`](templates/README.md).

## Full References Index

| Document | Skill / Domain | Main Use |
| -------- | -------------- | -------- |
| [MCP Layered Architecture, Pipeline, and HTTP Transport](ai/mcp-server/references/architecture-and-pipeline.md) | AI / MCP | 9-layer MCP design, registry, JSON-RPC dispatcher, `executeTool` pipeline, Streamable HTTP/SSE, rate limiting |
| [OAuth 2.1, DCR, and Encrypted RLS Sessions for MCP](ai/mcp-server/references/oauth2-and-rls-sessions.md) | AI / MCP | RFC 9728/8414/7591 discovery, redirect allowlists, PKCE S256, rotating refresh, AES-256-GCM DB sessions + refresh lease |
| [MCP Six-Layer Access Policy, Tool Design, and Auditability](ai/mcp-server/references/policy-and-tool-design.md) | AI / MCP | Fail-closed policy cache, client-origin ceilings, `dry_run`/`confirm`, closed catalogs, DB-side counts, zero-PII audit |
| [MCP Testing Strategy, Anti-Patterns, and Review Checklist](ai/mcp-server/references/testing-and-anti-patterns.md) | AI / MCP | 4-layer test pyramid, 9 production anti-patterns, pre-ship security checklist |
| [Next.js App Router: Server-First Architecture](frontend/references/nextjs-app-router-server-first.md) | Frontend | RSC-first component boundaries, server data/mutations, caching, streaming, `proxy.ts`, validation, and a practical App Router review checklist |
| [Authenticated App Router Link Prefetch Best Practices](frontend/references/authenticated-app-router-link-prefetch-best-practices.md) | Frontend | Viewport RSC prefetch vs authenticated dashboards; one link wrapper; how to measure in production |
| [Client-Side Step Navigation in Server-Rendered Routes](frontend/references/client-side-step-navigation-in-server-rendered-routes.md) | Frontend | Switch wizard steps in the browser when the catalog is already on the page, keep the URL in sync, and use the server only for real stage changes |
| [Resilient Autosave Queue for Long Forms](frontend/references/resilient-autosave-queue-for-long-forms.md) | Frontend | Idle-based saves, one request in flight, batching, offline pause, backoff, flush on leave, and local backup |
| [Request-Path Config Cache Best Practices](backend/references/request-path-config-cache-best-practices.md) | Backend | Short TTL process cache for rarely changing flags in middleware; do not skip session checks |
| [Cache-Aside Best Practices](backend/references/cache-aside-best-practices.md) | Backend | Cache-aside reads, invalidation, TTLs, stampede prevention, and degraded operation |
| [Concurrent Inventory Reservation](backend/references/concurrent-inventory-reservation.md) | Backend | Atomic scarce-inventory reservation, expiry, idempotency, retries, and payment boundaries |
| [Optimistic Concurrency for Autosaved Records](backend/references/optimistic-concurrency-for-autosaved-records.md) | Backend | Version-checked batch writes, per-item conflicts, equal-value retries, and user-chosen resolution |
| [Round-Trip Budget for Cross-Region Request Paths](backend/references/round-trip-budget-for-cross-region-request-paths.md) | Backend | Count sequential round trips per page and action, share request-scoped reads, parallelize, and let RLS be the write-path authority |
| [Server-Sent Events Best Practices](backend/references/server-sent-events-best-practices.md) | Backend | SSE, EventSource, real-time updates, Redis Pub/Sub fanout, connection management, and WebSocket trade-offs |
| [Horizontal Scaling and Load Balancing Best Practices](architecture/references/horizontal-scaling-and-load-balancing-best-practices.md) | Architecture | Vertical vs horizontal scaling, load balancers, L4/L7 trade-offs, algorithms, and operational validation |
| [URL Shortener System Design](architecture/references/url-shortener-system-design.md) | Architecture | High-read redirects, key generation, caching, abuse controls, and asynchronous analytics |
| [Resumable File Storage and Sync](architecture/references/resumable-file-storage-and-sync.md) | Architecture | Metadata, object storage, resumable uploads, integrity, synchronization, and async processing |
| [Live Scoreboard System Design](architecture/references/live-scoreboard-system-design.md) | Architecture | Authoritative updates, pub/sub fan-out, SSE/WebSockets, snapshots, and reconnect recovery |
| [Video Platform Architecture](architecture/references/video-platform-architecture.md) | Architecture | Upload, object storage, transcoding, renditions, CDN delivery, and high-scale interactions |
| [Microservice Boundaries and Domain-Driven Design](architecture/references/microservices-boundaries-and-ddd.md) | Architecture | Bounded contexts, service ownership, modular monoliths, and avoiding premature decomposition |
| [Avoiding Dual Write with the Transactional Outbox](architecture/references/dual-write-and-transactional-outbox.md) | Architecture | Atomic state changes, reliable publication, idempotent consumers, and replayable integration events |
| [CQRS for Scalable Read and Write Models](architecture/references/cqrs-for-scalable-read-and-write-models.md) | Architecture | Separate command and query models when read/write asymmetry and query shape create measurable pressure |
| [Event-Driven Architecture for Scalable Services](architecture/references/event-driven-architecture-for-scalable-services.md) | Architecture | Durable events, asynchronous consumers, delivery guarantees, replay, and operational validation |
| [Microservice Orchestration, Choreography, and the Saga Pattern](architecture/references/microservice-orchestration-choreography-and-sagas.md) | Architecture | Distributed multi-service workflows, orchestration vs choreography, pivot & compensating transactions, idempotent sagas |
| [Event Sourcing: Building Audit-Grade Systems Beyond CRUD](architecture/references/event-sourcing-beyond-crud.md) | Architecture | Append-only event stores, pure aggregate rehydration, CQRS projections, snapshots, optimistic concurrency, upcasting, and LGPD/GDPR privacy |
| [Authentication System Design Best Practices](security/references/authentication-system-design-best-practices.md) | Security | Build-vs-buy auth decisions, password storage, sessions, cookies, recovery, MFA, abuse protection, and operational controls |
| [Supabase JWT Signing Keys and Local Session Verification](security/references/supabase-jwt-signing-keys-and-local-session-verification.md) | Security | Verify tokens locally with `getClaims()`, check the real signing algorithm in logs, rotate to an asymmetric key safely, and keep a strict path for sensitive actions |
| [Software Failure Prevention and Safe Operation](safety/references/software-failure-prevention-and-safe-operation.md) | Safety | Validation, independent safeguards, fail-safe behavior, staged rollout, and lessons from catastrophic software failures |
| [Database Sharding Best Practices](database/references/database-sharding-best-practices.md) | Database | Horizontal database scaling, shard keys, routing, rebalancing, distributed queries, and sharding trade-offs |
| [Choosing a Database by Access Pattern](database/references/choosing-a-database-by-access-pattern.md) | Database | Select storage from invariants, access patterns, consistency, workload, and operational constraints |
| [PostgreSQL Text Search Best Practices](database/references/postgresql-text-search-best-practices.md) | Database | Full Text Search, `pg_trgm`, GIN indexes, ranking, performance, and search safety |
| [Supabase Row Level Security Best Practices](database/references/supabase-row-level-security-best-practices.md) | Database | RLS policies, Supabase Auth roles, `USING` vs `WITH CHECK`, multi-tenant authorization, functions, views, storage, and performance |
| [SOLID Principles as Design Constraints](general/references/solid-principles-as-design-constraints.md) | General | Apply SOLID through coupling, cohesion, substitutability, and change-oriented design questions |
| [Object Calisthenics for Cohesive Code](general/references/object-calisthenics-for-cohesive-code.md) | General | Use strict object-oriented constraints as a refactoring lens for cohesion and encapsulation |
| [Design Pattern Selection Guide](general/references/design-pattern-selection-guide.md) | General | Select Adapter, Decorator, Observer, State, Facade, Strategy, Proxy, Factory, and related patterns by design pressure |
| [YAGNI and Complexity Control](general/references/yagni-and-complexity-control.md) | General | Control speculative abstractions and architecture complexity with evidence-driven decisions |
| [Representing Money Without Floating-Point Errors](general/references/money-without-floating-point-errors.md) | General | Integer minor units, decimal arithmetic, currency, rounding, and financial correctness |
| [Renato Augusto Tech Channel Audit](general/references/renato-augusto-tech-channel-audit.md) | General | Catalog of the channel's technical themes, duplication checks, and Code Learning coverage |
| [Measuring Request Cost From Backend Logs](devops/references/measuring-request-cost-from-backend-logs.md) | DevOps | Per-user call grouping, baselines, algorithm and identity-call share, runaway-writer detection, and a cheap server alarm |
| [Verifying Authenticated Flows in a Real Browser Against a Local Stack](testing/references/verifying-authenticated-flows-in-a-real-browser-against-a-local-stack.md) | Testing | OTP login via a local mail catcher, fetch counting, simulating a second device, offline, and reload-restore |

## Principles

- Separate durable technical knowledge from local project context.
- Use **progressive disclosure**: keep each `SKILL.md` focused on routing, decisions, and checklists; put deep guides in `references/` and copyable code in `examples/`.
- Explain when a practice applies and when it does not.
- Include concrete examples and objective validation steps.
- Document anti-patterns because they help agents avoid common regressions.
- Credit the original source of inspiration separately from official references, while keeping each guide useful as a standalone reference.

## File Conventions

- Each domain (or major topic under a domain, e.g., `ai/mcp-server/`) is a Skill directory:
  - `SKILL.md` — YAML frontmatter (`name`, `description`), decision matrix, selective reading table, and review checklist.
  - `references/*.md` — kebab-case deep guides with full source YAML frontmatter.
  - `examples/*` — optional executable or copy-pasteable code skeletons.
- Symlink every skill into `.agents/skills/<skill-name>` so coding agents discover it automatically.
- Update both the domain `SKILL.md` selective-reading table and this root `README.md` whenever adding, moving, or renaming a reference.

## Source Metadata

Each reference document under `references/` starts with YAML frontmatter:

```yaml
---
title: "Human-readable title"
domain: database | backend | frontend | testing | security | architecture | devops | data | ai | safety | general
category: "Specific category inside the domain"
status: draft | stable | proven
last_reviewed: YYYY-MM-DD
tags:
  - tag-one
  - tag-two
applies_to:
  - "Technology, language, framework, or context"
related:
  - "relative/path-to-related-reference.md"
intended_use:
  - human-reference
  - agent-reference
---
```

## License

This project is licensed under the [MIT License](LICENSE).
