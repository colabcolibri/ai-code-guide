# AI Code Guide

![AI Code Guide source anatomy](assets/ai-code-guide-source-anatomy.png)

Practical, project-agnostic programming references for humans and AI coding agents.

## Purpose

This repository stores durable programming practices: recommended decisions, trade-offs, implementation patterns, validation steps, and anti-patterns.

The goal is not to ship agents, prompts, automations, or specialist tooling directly. The goal is to maintain a practical knowledge base that can be referenced by humans, coding agents, custom instructions, agent memory, or future specialist tools.

The only agent-facing asset in this repository is a helper skill for writing new source documents consistently. It exists to keep the knowledge base well structured; it is not the product of the repository.

## Index

| Document | Domain | Main Use |
| -------- | ------ | -------- |
| [Authenticated App Router Link Prefetch Best Practices](frontend/authenticated-app-router-link-prefetch-best-practices.md) | Frontend | Viewport RSC prefetch vs authenticated dashboards; one link wrapper; how to measure in production |
| [Request-Path Config Cache Best Practices](backend/request-path-config-cache-best-practices.md) | Backend | Short TTL process cache for rarely changing flags in middleware; do not skip session checks |
| [Horizontal Scaling and Load Balancing Best Practices](architecture/horizontal-scaling-and-load-balancing-best-practices.md) | Architecture | Vertical vs horizontal scaling, load balancers, L4/L7 trade-offs, algorithms, and operational validation |
| [Server-Sent Events Best Practices](backend/server-sent-events-best-practices.md) | Backend | SSE, EventSource, real-time updates, Redis Pub/Sub fanout, connection management, and WebSocket trade-offs |
| [Authentication System Design Best Practices](security/authentication-system-design-best-practices.md) | Security | Build-vs-buy auth decisions, password storage, sessions, cookies, recovery, MFA, abuse protection, and operational controls |
| [Database Sharding Best Practices](database/database-sharding-best-practices.md) | Database | Horizontal database scaling, shard keys, routing, rebalancing, distributed queries, and sharding trade-offs |
| [PostgreSQL Text Search Best Practices](database/postgresql-text-search-best-practices.md) | Database | Full Text Search, `pg_trgm`, GIN indexes, ranking, performance, and search safety |
| [Supabase Row Level Security Best Practices](database/supabase-row-level-security-best-practices.md) | Database | RLS policies, Supabase Auth roles, `USING` vs `WITH CHECK`, multi-tenant authorization, functions, views, storage, and performance |
| [Supabase JWT Signing Keys and Local Session Verification](security/supabase-jwt-signing-keys-and-local-session-verification.md) | Security | Verify tokens locally with `getClaims()`, check the real signing algorithm in logs, rotate to an asymmetric key safely, and keep a strict path for sensitive actions |
| [Round-Trip Budget for Cross-Region Request Paths](backend/round-trip-budget-for-cross-region-request-paths.md) | Backend | Count sequential round trips per page and action, share request-scoped reads, parallelize, and let RLS be the write-path authority |
| [Resilient Autosave Queue for Long Forms](frontend/resilient-autosave-queue-for-long-forms.md) | Frontend | Idle-based saves, one request in flight, batching, offline pause, backoff, flush on leave, and local backup |
| [Optimistic Concurrency for Autosaved Records](backend/optimistic-concurrency-for-autosaved-records.md) | Backend | Version-checked batch writes, per-item conflicts, equal-value retries, and user-chosen resolution |
| [Client-Side Step Navigation in Server-Rendered Routes](frontend/client-side-step-navigation-in-server-rendered-routes.md) | Frontend | Switch wizard steps in the browser when the catalog is already on the page, keep the URL in sync, and use the server only for real stage changes |
| [Measuring Request Cost From Backend Logs](devops/measuring-request-cost-from-backend-logs.md) | DevOps | Per-user call grouping, baselines, algorithm and identity-call share, runaway-writer detection, and a cheap server alarm |
| [Verifying Authenticated Flows in a Real Browser Against a Local Stack](testing/verifying-authenticated-flows-in-a-real-browser-against-a-local-stack.md) | Testing | OTP login via a local mail catcher, fetch counting, simulating a second device, offline, and reload-restore |

## Principles

- Separate durable technical knowledge from local project context.
- Explain when a practice applies and when it does not.
- Include concrete examples and objective validation steps.
- Document anti-patterns because they help agents avoid common regressions.
- Write for both humans and agents: predictable structure, clear language, and low coupling.
- Credit the original source of inspiration separately from official references, as a matter of respect and attribution, while keeping each guide useful as a standalone reference.

## File Conventions

- Use kebab-case names that are readable to humans, for example `postgresql-text-search-best-practices.md`.
- Group content by domain: `database/`, `frontend/`, `backend/`, `testing/`, `security/`, `architecture/`, `devops/`, `data/`, `ai/`.
- One file should cover one coherent practice. Split the document when it starts mixing independent decisions.
- Update this index whenever adding, moving, or renaming a reference.

## Source Metadata

Each source document should start with YAML frontmatter so the knowledge base can later be searched, related, or imported into agent tooling without rewriting every file.

Use this shape:

```yaml
---
title: "Human-readable title"
domain: database | backend | frontend | testing | security | architecture | devops | data | ai | general
category: "Specific category inside the domain"
status: draft | stable | proven
last_reviewed: YYYY-MM-DD
tags:
  - tag-one
  - tag-two
applies_to:
  - "Technology, language, framework, or context"
related:
  - "relative/path-to-related-source.md"
intended_use:
  - human-reference
  - agent-reference
---
```

Keep metadata useful, not exhaustive. Prefer stable tags and relationships over trying to model everything upfront.

## Source Attribution

When a guide is inspired by an article, video, talk, thread, code review, incident, or documentation page, include a short source note in the guide. This is meant to give credit to the original material that sparked the guide, even when the final document is rewritten, expanded, and made project-agnostic.

Use this shape:

```markdown
## Source Inspiration

This guide was inspired by:

- [Title or short description](https://example.com): one-sentence note about the specific idea, example, or framing adapted from the source.

## References

- Official documentation and stable technical references.
```

Keep source inspiration separate from references:

- `Source Inspiration` credits the material that inspired or originated the guide.
- `References` lists authoritative or supporting technical material.

## License

This project is licensed under the [MIT License](LICENSE).
