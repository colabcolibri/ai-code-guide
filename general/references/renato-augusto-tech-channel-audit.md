---
title: "Renato Augusto Tech Channel Audit"
domain: general
category: "documentation"
status: stable
last_reviewed: 2026-12-19
tags: [source-audit, programming, architecture, system-design, catalog]
applies_to: ["Renato Augusto Tech YouTube channel", "Code Learning source curation"]
related: []
intended_use: [human-reference, agent-reference]
intended_agents: [architecture, backend, database, security, code-review]
---

# Renato Augusto Tech Channel Audit

## Scope and Method

The channel page reported 63 videos during the initial audit (2026-10-14) and 67 videos during the follow-up audit (2026-12-19). Videos were grouped by durable programming practice rather than copied as transcripts. Each candidate was compared with the existing Code Learning index before a document was added.

The channel contains a mixture of technical lessons, system-design walkthroughs, career advice, book recommendations, and incident storytelling. Only the first four categories produce source documents here when they contain a reusable engineering decision, implementation pattern, validation method, or anti-pattern.

## Coverage Matrix

| Channel theme | Representative videos | Code Learning treatment |
| --- | --- | --- |
| CQRS and read/write separation | CQRS guide | `architecture/references/cqrs-for-scalable-read-and-write-models.md` |
| Event Sourcing beyond CRUD | Event Sourcing (2026-11) | New (2026-12-19): `architecture/references/event-sourcing-beyond-crud.md` |
| Microservice orchestration, choreography & Sagas | Orquestração e Coreografia de Microsserviços (2026-12) | New (2026-12-19): `architecture/references/microservice-orchestration-choreography-and-sagas.md` |
| Dual write and reliable publication | Dual Write | `architecture/references/dual-write-and-transactional-outbox.md` |
| Event-driven services | Event-driven architecture | `architecture/references/event-driven-architecture-for-scalable-services.md` |
| Cache-aside | Cache-Aside | `backend/references/cache-aside-best-practices.md` |
| Read-heavy and scalable system design | URL shortener, live scoreboard | `architecture/references/url-shortener-system-design.md`, `architecture/references/live-scoreboard-system-design.md` |
| File and media platforms | Google Drive, YouTube | `architecture/references/resumable-file-storage-and-sync.md`, `architecture/references/video-platform-architecture.md` |
| Scarce inventory and concurrency | Ticketmaster | `backend/references/concurrent-inventory-reservation.md` |
| Service boundaries and DDD | Microservices and DDD | `architecture/references/microservices-boundaries-and-ddd.md` |
| Database selection | Choosing the right database | `database/references/choosing-a-database-by-access-pattern.md` |
| Database sharding | Sharding | `database/references/database-sharding-best-practices.md` |
| Load balancing and scaling | Load Balancing, scaling to one million users | `architecture/references/horizontal-scaling-and-load-balancing-best-practices.md` |
| Search and query performance | Intelligent database search | `database/references/postgresql-text-search-best-practices.md` |
| Real-time browser delivery | Server-Sent Events | `backend/references/server-sent-events-best-practices.md` |
| Authentication and password storage | Password storage | `security/references/authentication-system-design-best-practices.md` |
| SOLID and layered design | SOLID series, Adapter | `general/references/solid-principles-as-design-constraints.md` |
| Object-oriented refactoring | Object Calisthenics series | `general/references/object-calisthenics-for-cohesive-code.md` |
| GoF design patterns | Factory, Adapter, Facade, Decorator, Observer, State, Template Method, Proxy, Strategy, Singleton | `general/references/design-pattern-selection-guide.md` |
| Complexity control | YAGNI | `general/references/yagni-and-complexity-control.md` |
| Financial correctness | Floating-point money | `general/references/money-without-floating-point-errors.md` |
| Software safety and reliability | Therac-25, Ariane 5 | `safety/references/software-failure-prevention-and-safe-operation.md` |

## Excluded From Source Documents

The following categories were catalogued but do not create durable programming-practice documents by themselves:

- career, hiring, interview trends, standing out in a saturated market, and programming-abroad advice (including the 2026-11/2026-12 career videos);
- whether programming remains worthwhile in the AI era;
- postgraduate education and becoming an architect;
- book recommendation videos without a distinct implementation practice;
- general motivation, soft skills, and learning advice;
- channel Q&A episodes unless a specific practice is extracted separately.

## Duplication Check

The existing repository was checked before adding documents. In particular, the audit intentionally reuses the existing references for sharding, load balancing, PostgreSQL search, SSE, and authentication instead of creating parallel guides.

## Result

The channel's durable technical content is represented by the existing references plus the new gap documents listed in the matrix. The repository index in `README.md` is the authoritative list of deliverable source documents.

## Source

- [Renato Augusto Tech channel](https://www.youtube.com/@RenatoAugustoTech/videos)
