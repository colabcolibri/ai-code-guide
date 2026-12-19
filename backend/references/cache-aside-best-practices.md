---
title: "Cache-Aside Best Practices"
domain: backend
category: "caching"
status: draft
last_reviewed: 2026-10-14
tags: [cache-aside, caching, redis, performance, invalidation, stale-cache]
applies_to: ["read-heavy services", "Redis-backed APIs", "database-backed applications"]
related:
  - "backend/references/request-path-config-cache-best-practices.md"
  - "architecture/references/cqrs-for-scalable-read-and-write-models.md"
intended_use: [human-reference, agent-reference, implementation-reference, code-review-reference]
intended_agents: [backend, architecture, database, code-review]
---

# Cache-Aside Best Practices

## Purpose

Cache-aside keeps the application responsible for loading data into a cache. On a miss, the service reads the source of truth, stores the result with an explicit TTL, and returns it. On writes, it updates the source and invalidates or refreshes affected keys.

## Decision Summary

- Cache data that is expensive to compute or fetch and can tolerate a defined freshness window.
- Use stable, versioned key names and bounded values.
- Apply TTLs as a safety net, not as the only invalidation strategy.
- Treat cache failure as a degraded path; the database must remain correct.
- Prevent stampedes with request coalescing, jittered TTLs, or short locks where justified.

## Flow

```mermaid
flowchart TD
    R[Request] --> C{Cache hit?}
    C -- yes --> V[Return cached value]
    C -- no --> D[Read source of truth]
    D --> W[Write cache with TTL]
    W --> V
    U[Successful write] --> I[Invalidate or refresh affected key]
```

## Validation

Measure hit ratio, miss latency, stale responses, eviction rate, memory use, stampede behavior, and database load during cache outage. Test invalidation after updates and ensure authorization is still enforced when cached data is returned.

## Anti-Patterns

- Caching user-specific or authorization-sensitive data under shared keys.
- Treating a cache as the only copy of critical state.
- Omitting TTLs because invalidation “should always work.”
- Caching unbounded query results or arbitrary request parameters.
- Returning stale data without documenting the freshness contract.

## Source Inspiration

This guide was inspired by:

- [CACHE-ASIDE: Escalabilidade, Performance e Arquitetura de Software](https://www.youtube.com/watch?v=vRO0UfvsbDw): cache-aside as a performance and system-design pattern with explicit trade-offs.

## References

- [Request-Path Config Cache Best Practices](request-path-config-cache-best-practices.md)
