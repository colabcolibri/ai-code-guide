---
title: "Event-Driven Architecture for Scalable Services"
domain: architecture
category: "event-driven"
status: draft
last_reviewed: 2026-10-14
tags: [event-driven, messaging, asynchronous-processing, scalability, reliability]
applies_to: ["distributed services", "high-throughput workflows", "asynchronous integrations"]
related: []
intended_use: [human-reference, agent-reference, implementation-reference]
intended_agents: [architecture, backend, devops]
---

# Event-Driven Architecture for Scalable Services

## Purpose

Use events to communicate that something happened, allowing producers and consumers to evolve and scale independently. Event-driven architecture reduces synchronous coupling, but introduces delivery, ordering, duplication, and observability concerns.

## Decision Summary

- Use events for durable facts and asynchronous reactions, not for every function call.
- Keep synchronous APIs for operations that need an immediate answer or a single transactional decision.
- Publish events reliably with a transactional outbox or CDC.
- Assume at-least-once delivery and make consumers idempotent.
- Define ordering, replay, retention, schema evolution, and failure handling before production.

## Recommended Flow

```mermaid
flowchart LR
    A[Command API] --> S[Authoritative service]
    S --> D[(Database)]
    S --> O[(Outbox)]
    O --> B[Broker]
    B --> C1[Consumer: search index]
    B --> C2[Consumer: notifications]
    B --> C3[Consumer: analytics]
```

## Validation

Test duplicate delivery, consumer restart, broker outage, poison messages, schema upgrades, replay from a known offset, and ordering for the same aggregate. Monitor consumer lag, retry volume, dead-letter count, event age, and processing latency.

## Anti-Patterns

- Using a broker to hide unclear ownership or poor domain boundaries.
- Treating asynchronous publication as exactly-once.
- Allowing consumers to depend on private database tables instead of event contracts.
- Making a user-facing request depend on a long chain of synchronous consumers.

## Source Inspiration

This guide was inspired by:

- [Arquitetura Orientada a Eventos | O Guia Completo para ESCALAR MICROSSERVIÇOS](https://www.youtube.com/watch?v=8xFBQc1A4B): event-driven communication as a scaling and decoupling strategy for distributed services.

## References

- Transactional outbox and durable message-consumer patterns.
