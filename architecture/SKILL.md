---
name: system-architecture
description: Make sound system design and architectural boundary decisions. Use when designing distributed systems, evaluating modular monoliths vs microservices, coordinating multi-service workflows with orchestration/choreography/sagas, adopting Event Sourcing beyond CRUD, preventing dual writes with transactional outbox, deciding on CQRS or event-driven architectures, planning horizontal scaling and load balancing, or designing high-scale systems (URL shorteners, resumable file storage, live scoreboards, video platforms).
---

# System Architecture

Decision router and deep reference library for distributed systems, service boundaries, scalability, and data consistency patterns.

## Core Principles

1. **Start with a modular monolith:** decompose into microservices only when team autonomy, independent scaling, or failure isolation creates measurable pressure.
2. **Protect invariants atomically:** never rely on "write DB, then publish event" without a transactional outbox or idempotent recovery.
3. **Separate models only under asymmetric load:** adopt CQRS and event-driven consumers when read/write shapes or throughput genuinely diverge.
4. **Design for failure and replay:** assume retries, duplicate deliveries, partial failures, and reconnects are normal operating conditions.

---

## Selective Reading (Open Only What You Need)

| Problem / System Design Question | Read |
| -------------------------------- | ---- |
| Modular monolith vs microservices, bounded contexts, service ownership | [references/microservices-boundaries-and-ddd.md](references/microservices-boundaries-and-ddd.md) |
| Preventing DB + message broker inconsistency (dual-write bug) | [references/dual-write-and-transactional-outbox.md](references/dual-write-and-transactional-outbox.md) |
| Splitting read and write models under asymmetric query/write pressure | [references/cqrs-for-scalable-read-and-write-models.md](references/cqrs-for-scalable-read-and-write-models.md) |
| Durable events, async consumers, delivery guarantees, replay | [references/event-driven-architecture-for-scalable-services.md](references/event-driven-architecture-for-scalable-services.md) |
| Multi-service workflow coordination: orchestration vs choreography, Saga pattern, compensations | [references/microservice-orchestration-choreography-and-sagas.md](references/microservice-orchestration-choreography-and-sagas.md) |
| Append-only event stores, rehydration, projections, snapshots, upcasting (beyond CRUD) | [references/event-sourcing-beyond-crud.md](references/event-sourcing-beyond-crud.md) |
| Vertical vs horizontal scaling, L4/L7 load balancing, health checks | [references/horizontal-scaling-and-load-balancing-best-practices.md](references/horizontal-scaling-and-load-balancing-best-practices.md) |
| High-read redirects, key generation, caching, abuse controls | [references/url-shortener-system-design.md](references/url-shortener-system-design.md) |
| Chunked/resumable uploads, object storage, integrity, sync | [references/resumable-file-storage-and-sync.md](references/resumable-file-storage-and-sync.md) |
| Real-time fan-out, authoritative updates, snapshots, reconnects | [references/live-scoreboard-system-design.md](references/live-scoreboard-system-design.md) |
| Video upload, transcoding, renditions, CDN delivery | [references/video-platform-architecture.md](references/video-platform-architecture.md) |

---

## Decision Matrix

| Pressure | Default Recommendation |
| -------- | ---------------------- |
| Unclear domain boundaries in a growing app | Keep a modular monolith with explicit bounded contexts before splitting processes |
| Need to update DB and notify another system | Transactional Outbox + idempotent consumer (avoid dual writes) |
| Multi-step workflow spanning 4+ microservices with rollbacks | Orchestrated Saga (with idempotent compensations) + choreography for side-effect fan-out |
| Audit-grade ledger or temporal history where past facts *are* the truth | Event Sourcing + CQRS projections + snapshots (never as a default for simple CRUD) |
| Complex reporting queries slowing OLTP writes | Read replicas or targeted materialized views before full CQRS |
| Stateless web tier hitting CPU limits | Horizontal scaling behind L7 load balancer + externalized session/state |
| Real-time one-way updates to many browsers | Snapshot + SSE/WebSocket fan-out with reconnect cursor |
| Large file or video ingestion | Direct-to-object-storage presigned/resumable upload + async processing worker |

---

## Workflows

### When designing a new system or subsystem
1. **Map invariants first:** list what must be strongly consistent (single transaction) vs what can be eventually consistent (async event/worker).
2. **Draw bounded contexts:** group tables and writes by domain ownership (`references/microservices-boundaries-and-ddd.md`); avoid shared-table writes across modules.
3. **Check for dual writes:** anywhere a request writes to a DB *and* calls a broker/webhook/search index, introduce an outbox table (`references/dual-write-and-transactional-outbox.md`).
4. **Budget scale by bottleneck:** identify whether pressure is read-heavy, write-heavy, fan-out, or media-heavy, and open only the matching reference above.

### When reviewing an architecture proposal or PR
1. Ask: *"What happens if the process crashes between step A and step B?"*
2. Ask: *"What happens if this event or HTTP call is delivered twice or out of order?"*
3. Ask: *"Does this distributed boundary solve a measured bottleneck, or just add network latency?"*

---

## Red Flags (Anti-Patterns to Catch Immediately)

- **Dual write without outbox:** `await db.save(...)` followed by `await queue.publish(...)` — a crash between them silently drops events.
- **Distributed monolith:** microservices that share one database schema or must be deployed in lockstep.
- **Premature CQRS / Event Sourcing:** splitting read/write stores or building an event store for a simple CRUD domain with no query asymmetry or audit-ledger requirement.
- **Choreography pinball:** chaining 6+ implicit events across services with no single place to inspect workflow state or drive compensations.
- **Sticky-session scaling:** storing user session state in local process memory behind a load balancer.
- **Proxying large binary uploads through app servers:** saturates app RAM/sockets instead of using presigned object-storage uploads.

---

## Architecture Review Checklist

- [ ] Every cross-boundary write has an explicit atomicity, outbox, or idempotency strategy.
- [ ] Service/module boundaries follow domain ownership, not technical layers.
- [ ] Consumers tolerate duplicate and out-of-order deliveries cleanly.
- [ ] Scaling bottlenecks are backed by measurement before introducing distributed complexity.
- [ ] Real-time and async flows have a snapshot/replay recovery path after disconnects.
