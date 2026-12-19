---
title: "CQRS for Scalable Read and Write Models"
domain: architecture
category: "scalability"
status: draft
last_reviewed: 2026-10-14
tags:
  - cqrs
  - scalability
  - database
  - read-model
  - write-model
  - eventual-consistency
  - architecture
applies_to:
  - "high-read or high-write applications"
  - "transactional systems with specialized queries"
  - "distributed systems"
related: []
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
  - code-review-reference
intended_agents:
  - architecture
  - backend
  - database
  - code-review
---

# CQRS for Scalable Read and Write Models

## Purpose

CQRS (Command Query Responsibility Segregation) separates the model used to change state from the model used to read state. The goal is to let each side evolve and scale according to its workload instead of forcing one database model to optimize for conflicting needs.

CQRS is an architectural option, not a default CRUD replacement. It is most useful when the write domain has strong invariants and the read side needs denormalized, specialized, or independently scalable projections.

## Video-Derived Walkthrough

The source video uses an e-commerce system to make the decision path concrete:

1. A traditional CRUD service reads and writes a single PostgreSQL model.
2. Product pages generate many more reads than writes, and each read may join products, inventory, sellers, prices, shipping, reviews, questions, and related products.
3. Expensive reads compete with writes for CPU, memory, I/O, cache, and connection-pool capacity.
4. Vertical scaling, indexes, and read replicas can help, but each has limits. Indexes accelerate reads while adding write-maintenance cost; replicas increase read capacity but do not make an inherently expensive query cheap.
5. CQRS moves the separation into the application architecture: a write service owns the normalized source of truth, while a read service queries a projection designed for the consumer.
6. Change Data Capture (CDC), messaging, and a worker keep the read projection updated. Tools such as Debezium and Kafka are examples of implementation choices, not requirements.
7. The result is faster, independently scalable reads at the cost of duplication, operational complexity, and eventual consistency.

## Decision Summary

- Keep commands responsible for intent and state transitions.
- Keep queries side-effect free and optimized for presentation or reporting.
- Start with separate application responsibilities; use separate physical stores only when the workload justifies the operational cost.
- Treat projections as rebuildable materialized views, not as the authoritative source of truth.
- Make consistency expectations explicit: writes can be immediately consistent while read projections are eventually consistent.
- Prefer a simpler transaction script or modular monolith when the system has no meaningful read/write asymmetry.
- Apply CQRS selectively; it can be limited to one bounded context or high-pressure workflow instead of the whole system.

## When To Use

CQRS is a good candidate when one or more of these conditions are true:

- Reads greatly outnumber writes, or the reverse.
- The write model is normalized and invariant-heavy, while reads need joins, aggregates, or denormalized views.
- Different consumers need different read shapes and query indexes.
- Read traffic must scale independently from transactional writes.
- A domain event stream or reliable change feed is already part of the architecture.
- Queries are becoming difficult to optimize without compromising the write model.

Do not introduce CQRS merely to create more classes, repositories, or databases. For a small application with straightforward CRUD, a single model and transaction boundary usually have a lower total cost.

## Recommended Practice

### 1. Define the authoritative write model

Commands express business intent, such as `PlaceOrder`, `CancelOrder`, or `ChangeShippingAddress`. A command handler validates authorization and domain rules, applies the state transition, and commits the authoritative state in one transaction.

The write model should optimize for:

- invariants and constraints;
- transactional correctness;
- clear ownership of state changes;
- auditability of important decisions.

### 2. Define read models around use cases

Queries should request data in the shape consumers need. A read model may be denormalized and may contain precomputed values, search-friendly fields, or data assembled from several write-side entities.

Avoid exposing write entities directly as the API response when a purpose-built projection is clearer and more efficient.

### 3. Propagate changes reliably

After a successful write, publish the facts needed to update projections. The propagation mechanism must not lose an event between the database commit and message publication.

The transactional outbox pattern is a common choice:

```mermaid
flowchart LR
    C[Client] --> H[Command handler]
    H --> T[Write transaction]
    T --> W[(Write model)]
    T --> O[(Outbox)]
    O --> P[Publisher]
    P --> E[Domain or integration event]
    E --> R[Projection worker]
    R --> Q[(Read model)]
    Client2[Read client] --> QR[Query handler]
    QR --> Q
```

The outbox record is committed with the write. A publisher retries delivery until the event is acknowledged, and projection workers must be idempotent because delivery can be repeated.

CDC is another propagation strategy. A CDC connector reads the database change log, emits change events to a broker, and a consumer transforms those events into the read-store shape. CDC reduces application-level dual writes, but it still requires ordering, retry, replay, schema-evolution, and idempotency decisions.

### 4. Make staleness visible

Eventual consistency is not a hidden implementation detail. Document which screens or operations require fresh data and which can tolerate a short delay. When necessary, return a version, timestamp, or `lastUpdatedAt` value so clients can reason about freshness.

For read-after-write flows, use one of these approaches:

- read from the write model for the immediate response;
- wait until the projection reaches the command's version;
- return the accepted command and let the client refresh asynchronously;
- route the user temporarily to a consistency-aware read path.

## Implementation Pattern

```ts
type PlaceOrder = {
  customerId: string;
  items: Array<{ productId: string; quantity: number }>;
};

async function handlePlaceOrder(command: PlaceOrder) {
  return db.transaction(async (tx) => {
    const order = await orderAggregate.place(command, tx);

    await tx.outbox.insert({
      type: "OrderPlaced",
      aggregateId: order.id,
      payload: { orderId: order.id, customerId: order.customerId },
    });

    return { orderId: order.id };
  });
}

async function projectOrderPlaced(event: OrderPlaced) {
  await readDb.transaction(async (tx) => {
    if (await tx.processedEvents.exists(event.id)) return;

    const order = await writeDb.orders.get(event.aggregateId);
    await tx.orderSummary.upsert({
      orderId: order.id,
      customerId: order.customerId,
      status: order.status,
      total: order.total,
    });
    await tx.processedEvents.insert({ eventId: event.id });
  });
}
```

The exact framework is not important. The important boundaries are the atomic write plus outbox, durable delivery, idempotent projection, and query-specific read shape.

## Validation

Validate a CQRS design with both correctness and operational tests:

- verify command invariants under concurrent requests;
- verify that an outbox row is created in the same transaction as the write;
- retry event delivery and confirm projections remain correct;
- replay events into an empty read store and compare it with expected projections;
- measure projection lag and alert when it exceeds the product's tolerance;
- test recovery after a failed projection, database outage, or poison message;
- compare query latency and write throughput against the simpler single-model design;
- verify authorization independently on command and query paths.

Useful metrics include command failure rate, outbox depth, event age, projection lag, replay duration, read-model query latency, and duplicate-event rate.

## Anti-Patterns

- Splitting into two databases before identifying a real scaling or modeling problem.
- Updating the write database and publishing a message as unrelated operations without an outbox or equivalent guarantee.
- Treating read models as authoritative and editing them directly.
- Assuming events are delivered exactly once; design for at-least-once delivery.
- Hiding eventual consistency from users and downstream consumers.
- Rebuilding projections with non-versioned or non-idempotent code.
- Sharing the same entity model and repository between commands and queries, defeating the separation.
- Using CQRS to compensate for missing indexes, poor query plans, or an unbounded data-access layer.
- Calling read replicas “CQRS.” Replicas separate database traffic, while CQRS separates command and query responsibilities, models, and usually application paths.

## Checklist

- [ ] Is there a concrete read/write asymmetry or model conflict?
- [ ] Is the authoritative state clearly identified?
- [ ] Are commands expressed as business intent rather than arbitrary field updates?
- [ ] Are query models designed around consumer use cases?
- [ ] Is write plus event capture atomic?
- [ ] Are delivery and projection handlers retryable and idempotent?
- [ ] Is projection lag observable and bounded by an explicit requirement?
- [ ] Is read-after-write behavior defined for each critical flow?
- [ ] Can read models be rebuilt from durable history or another authoritative source?
- [ ] Has the operational cost been compared with a simpler architecture?

## Source Inspiration

This guide was inspired by:

- [O GUIA COMPLETO DE CQRS | RESOLVENDO GARGALOS NO BANCO DE DADOS!](https://youtu.be/8Z8JAtEEan0): the e-commerce example, read/write asymmetry, read replicas versus CQRS, CDC, denormalized read models, and eventual consistency.

## References

- Related concept: transactional outbox pattern.
- Related concept: materialized views and projection rebuilds.
