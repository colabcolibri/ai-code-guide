---
title: "Avoiding Dual Write with the Transactional Outbox"
domain: architecture
category: "reliability"
status: draft
last_reviewed: 2026-10-14
tags: [dual-write, transactional-outbox, messaging, consistency, reliability]
applies_to: ["database plus message-broker workflows", "event-driven services", "distributed integrations"]
related:
  - "architecture/references/cqrs-for-scalable-read-and-write-models.md"
  - "architecture/references/event-driven-architecture-for-scalable-services.md"
intended_use: [human-reference, agent-reference, implementation-reference, code-review-reference]
intended_agents: [architecture, backend, database, code-review]
---

# Avoiding Dual Write with the Transactional Outbox

## Purpose

The dual-write problem occurs when one request must update a database and publish a message, but those operations do not share one atomic transaction. A crash between them can leave the database and downstream systems permanently out of sync.

## Decision Summary

- Treat the business database as the source of truth.
- Write the state change and an outbox record in the same database transaction.
- Publish outbox records asynchronously with retries.
- Make consumers idempotent and observable.
- Use an inbox or processed-event table when consumer-side deduplication is required.

## Recommended Flow

```mermaid
sequenceDiagram
    participant API
    participant DB
    participant Publisher
    participant Broker
    participant Consumer
    API->>DB: Transaction: update state + insert outbox row
    DB-->>API: Commit
    Publisher->>DB: Read unpublished rows
    Publisher->>Broker: Publish event
    Publisher->>DB: Mark published / record attempt
    Broker->>Consumer: Deliver event
    Consumer->>Consumer: Deduplicate by event ID
    Consumer->>Consumer: Apply side effect
```

## Implementation Pattern

```ts
await db.transaction(async (tx) => {
  const order = await tx.orders.place(command);
  await tx.outbox.insert({
    id: crypto.randomUUID(),
    type: "OrderPlaced",
    aggregateId: order.id,
    payload: { orderId: order.id },
  });
});
```

The publisher must tolerate crashes after sending but before marking the row published. Therefore duplicates are expected; the event ID is the deduplication key.

## Validation

Kill the publisher at every step of publication, retry the same event, delay the broker, and replay a backlog. Verify that the source state remains correct, all required events eventually appear, and consumers produce the same final state after duplicates.

## Anti-Patterns

- Updating the database and then calling the broker as two unrelated required steps.
- Marking an event published before the broker confirms receipt.
- Assuming a broker provides exactly-once business effects.
- Using timestamps instead of stable event IDs for deduplication.

## Source Inspiration

This guide was inspired by:

- [DUAL WRITE | O PROBLEMA QUE MAIS REPROVA PROGRAMADORES NAS ENTREVISTAS!](https://www.youtube.com/watch?v=voeWcHeYzLI): the failure window between database writes and message publication, and the role of the transactional outbox.

## References

- Transactional outbox and idempotent consumer patterns.
