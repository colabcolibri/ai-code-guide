---
title: "Live Scoreboard System Design"
domain: architecture
category: "system-design"
status: draft
last_reviewed: 2026-10-14
tags: [system-design, real-time, sse, websocket, pub-sub, caching]
applies_to: ["live scores", "real-time dashboards", "high-fanout updates"]
related:
  - "backend/references/server-sent-events-best-practices.md"
  - "architecture/references/event-driven-architecture-for-scalable-services.md"
intended_use: [human-reference, agent-reference, implementation-reference]
intended_agents: [architecture, backend, devops]
---

# Live Scoreboard System Design

## Purpose

Deliver rapidly changing scores to many readers while keeping the authoritative update path correct and the fan-out path efficient.

## Decision Summary

- Separate authoritative score updates from read distribution.
- Use an event stream or pub/sub layer to fan out accepted updates.
- Use SSE for predominantly server-to-client browser updates; use WebSockets when bidirectional interaction is required.
- Keep a current snapshot for reconnects and late subscribers.
- Include event IDs, sequence numbers, and timestamps so clients can detect gaps and stale updates.

## Flow

```mermaid
flowchart LR
    F[Feed or operator] --> W[Write service]
    W --> S[(Authoritative score state)]
    W --> B[Pub/Sub or event broker]
    B --> G[Fan-out gateway]
    G --> C[Connected clients]
    C -->|reconnect / gap| Q[Snapshot API]
    Q --> S
```

## Validation

Test bursts, duplicate events, out-of-order delivery, reconnects, missed messages, slow clients, broker outage, and a hot match with huge fan-out. Measure update-to-client latency, connection count, dropped connections, event lag, and snapshot recovery success.

## Anti-Patterns

- Making every browser poll the authoritative database aggressively.
- Assuming a live connection guarantees delivery of every event.
- Omitting a snapshot or replay path for reconnecting clients.
- Using a single global channel when clients only need selected matches.

## Source Inspiration

This guide was inspired by:

- [ARQUITETANDO O PLACAR AO VIVO DA COPA DO MUNDO](https://www.youtube.com/watch?v=GwK9hxNS7l4): separating score updates, fan-out, real-time delivery, and recovery for live audiences.

## References

- [Server-Sent Events Best Practices](../../backend/references/server-sent-events-best-practices.md)
