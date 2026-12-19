---
title: "URL Shortener System Design"
domain: architecture
category: "system-design"
status: draft
last_reviewed: 2026-10-14
tags: [system-design, url-shortener, high-read, key-generation, caching]
applies_to: ["redirect services", "high-read APIs", "system design interviews"]
related:
  - "backend/references/cache-aside-best-practices.md"
  - "architecture/references/horizontal-scaling-and-load-balancing-best-practices.md"
intended_use: [human-reference, agent-reference, implementation-reference]
intended_agents: [architecture, backend, database]
---

# URL Shortener System Design

## Purpose

Design a service that maps short identifiers to long URLs with very high read volume, low redirect latency, safe expiration, and predictable key generation.

## Decision Summary

- Separate the write path for creating links from the read path for redirects.
- Generate collision-free short keys with an explicit uniqueness constraint.
- Cache hot mappings because redirects are read-heavy.
- Keep the redirect path small and avoid unnecessary synchronous dependencies.
- Define abuse controls, expiration, ownership, analytics, and privacy requirements as part of the design.

## Core Flow

```mermaid
flowchart LR
    W[Create URL] --> API[Write API]
    API --> DB[(URL metadata)]
    R[Redirect request] --> LB[Load balancer]
    LB --> RS[Redirect service]
    RS --> C{Cache hit?}
    C -- yes --> U[HTTP redirect]
    C -- no --> DB
    DB --> C2[Populate cache]
    C2 --> U
```

## Key Design Choices

- Random or sequence-derived keys must handle collisions atomically.
- Base62 encoding is compact but does not itself guarantee uniqueness.
- Cache entries need a TTL and invalidation path for deletion or destination changes.
- Analytics should be asynchronous so logging does not slow redirects.
- Rate limits and malicious URL screening belong on creation and redirect paths.

## Validation

Load-test hot keys, cache outage, database failover, key collisions, expiration, deletion, abusive traffic, and analytics backpressure. Measure p95/p99 redirect latency, cache hit ratio, creation throughput, and error rate.

## Anti-Patterns

- Generating keys without a uniqueness constraint.
- Making every redirect wait for analytics storage.
- Treating the cache as the only source of truth.
- Ignoring open-redirect abuse, malware links, or privacy retention.

## Source Inspiration

This guide was inspired by:

- [Arquitetando um Encurtador de URL](https://www.youtube.com/watch?v=m_anIoKW7Jg): the high-read redirect workload and key-generation trade-offs in a system-design scenario.

## References

- [Cache-Aside Best Practices](../../backend/references/cache-aside-best-practices.md)
