---
title: "Microservice Orchestration, Choreography, and the Saga Pattern"
domain: architecture
category: "event-driven"
status: stable
last_reviewed: 2026-12-19
tags:
  - microservices
  - orchestration
  - choreography
  - saga-pattern
  - distributed-transactions
  - compensating-transactions
  - idempotency
  - workflow
applies_to:
  - "Distributed multi-service workflows"
  - "E-commerce checkouts, payments, fulfillment, and booking pipelines"
  - "Event-driven architectures requiring cross-service consistency"
related:
  - "architecture/references/event-driven-architecture-for-scalable-services.md"
  - "architecture/references/dual-write-and-transactional-outbox.md"
  - "architecture/references/microservices-boundaries-and-ddd.md"
  - "backend/references/concurrent-inventory-reservation.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
  - code-review-reference
intended_agents:
  - architecture
  - backend
  - code-review
---

# Microservice Orchestration, Choreography, and the Saga Pattern

## Purpose

Use this guide when a business workflow spans multiple services or databases (for example: create order -> reserve inventory -> charge payment -> schedule shipping) and cannot run inside a single ACID transaction.

Without an explicit coordination model, distributed workflows fail silently halfway through, leave partial state across services, or turn into untraceable chains of implicit events. This reference explains how to choose between **orchestration**, **choreography**, and **hybrid sagas**, and how to implement compensating transactions safely.

---

## Decision Summary

| Question | Default recommendation |
| -------- | ---------------------- |
| Should we use Two-Phase Commit (2PC) across microservices? | **No.** 2PC locks resources across network boundaries and hurts availability; use Sagas instead |
| When should we choose **Choreography**? | Small, decoupled flows (2–3 steps) where services simply react to domain facts without a central state machine |
| When should we choose **Orchestration**? | Complex workflows (4+ steps), branching logic, timeouts, retries, or explicit compensating transactions |
| Can both coexist in one system? | **Yes (Hybrid — often ideal):** orchestrate the core transactional Saga inside a bounded context, and broadcast outcome events via choreography to downstream consumers (notifications, analytics) |
| How do we undo a partial failure in a Saga? | Execute **idempotent compensating transactions** in reverse order (semantic undo, not DB rollback) |
| How do we prevent losing the next step on crash? | Persist saga state + outbox record in the same local transaction |

---

## When To Use

Use **Orchestration** when:
- the workflow has 4+ steps, conditional branches, timeouts, or human approvals;
- you need a single place to inspect workflow state, retry failed steps, and run compensations;
- teams struggle to understand "what happens after event X" from logs alone.

Use **Choreography** when:
- a domain fact (e.g., `OrderCompleted`) triggers independent side effects (send email, award loyalty points, update analytics);
- downstream consumers should be added or removed without modifying the producer;
- there is no complex multi-step rollback chain across consumers.

Do **not** introduce Sagas when all participating tables belong to the same database and bounded context — use a single ACID transaction instead.

---

## Mental Model

### Choreography vs Orchestration

```mermaid
flowchart LR
    subgraph Choreography["Choreography (Decentralized Events)"]
        direction LR
        C1[Order Service] -->|OrderCreated| B((Event Broker))
        B --> C2[Inventory Service]
        C2 -->|StockReserved| B
        B --> C3[Payment Service]
        C3 -->|PaymentApproved| B
        B --> C4[Shipping Service]
    end
```

```mermaid
sequenceDiagram
    autonumber
    participant Orch as Order Saga Orchestrator
    participant Inv as Inventory Service
    participant Pay as Payment Service
    participant Ship as Shipping Service

    Orch->>Inv: Command: ReserveStock (idempotencyKey)
    Inv-->>Orch: StockReserved
    Orch->>Pay: Command: ChargePayment (idempotencyKey)
    Pay-->>Orch: PaymentDeclined
    Note over Orch: Pivot failed -> run compensations in reverse
    Orch->>Inv: Command: ReleaseStock (idempotencyKey)
    Inv-->>Orch: StockReleased
    Orch->>Orch: Mark Order = CANCELLED
```

### Key Saga Concepts

1. **Compensable transactions:** steps before the point of no return that have a semantic undo (e.g., `ReserveStock` -> `ReleaseStock`, `CreatePendingOrder` -> `CancelOrder`).
2. **Pivot transaction:** the go/no-go step (commonly `ChargePayment`). If it fails, compensate prior steps; if it succeeds, the saga must drive forward to completion.
3. **Retryable transactions:** steps after the pivot (e.g., `ScheduleShipping`, `SendReceipt`) that must succeed eventually via retries and dead-letter handling — they are not rolled back.

---

## Recommended Practice

- **Persist orchestrator state durably:** store `saga_id`, `current_step`, `status`, `payload`, and `updated_at` in a database table (or a durable workflow engine like Temporal) so process restarts resume cleanly.
- **Make every command and compensation idempotent:** key every step by `(saga_id, step_name)` so network retries never double-charge or double-release stock.
- **Pair commands/events with the Transactional Outbox:** write local state change + outgoing command/event in the same DB transaction to eliminate dual-write bugs.
- **Enforce explicit timeouts per step:** a missing reply must transition the saga to retry or compensation rather than leaving orders stuck in `PENDING` forever.
- **Propagate `correlation_id` and `causation_id`:** every log line and message in both orchestration and choreography must carry trace IDs so operators can reconstruct the full flow.
- **Keep the orchestrator thin:** it owns **coordination state**, never domain invariants (inventory rules stay in Inventory Service; pricing rules stay in Billing).

---

## Implementation Pattern

### Minimal Durable Saga Orchestrator (TypeScript)

```ts
export type SagaStatus =
  | 'STARTED'
  | 'STOCK_RESERVED'
  | 'PAYMENT_CHARGED'
  | 'COMPLETED'
  | 'COMPENSATING'
  | 'FAILED'

export type OrderSagaState = {
  sagaId: string
  orderId: string
  status: SagaStatus
  version: number
}

export interface SagaParticipants {
  reserveStock(orderId: string, idempotencyKey: string): Promise<{ ok: true } | { ok: false; reason: string }>
  releaseStock(orderId: string, idempotencyKey: string): Promise<void>
  chargePayment(orderId: string, idempotencyKey: string): Promise<{ ok: true } | { ok: false; reason: string }>
  scheduleShipping(orderId: string, idempotencyKey: string): Promise<void>
}

export async function runOrderSaga(
  saga: OrderSagaState,
  participants: SagaParticipants,
  saveState: (next: OrderSagaState) => Promise<void>
): Promise<OrderSagaState> {
  // Step 1: Compensable transaction
  const stock = await participants.reserveStock(saga.orderId, `${saga.sagaId}:reserve-stock`)
  if (!stock.ok) {
    const failed: OrderSagaState = { ...saga, status: 'FAILED', version: saga.version + 1 }
    await saveState(failed)
    return failed
  }
  saga = { ...saga, status: 'STOCK_RESERVED', version: saga.version + 1 }
  await saveState(saga)

  // Step 2: Pivot transaction
  const payment = await participants.chargePayment(saga.orderId, `${saga.sagaId}:charge-payment`)
  if (!payment.ok) {
    saga = { ...saga, status: 'COMPENSATING', version: saga.version + 1 }
    await saveState(saga)

    // Semantic undo in reverse order (must be idempotent and retried until it succeeds)
    await participants.releaseStock(saga.orderId, `${saga.sagaId}:release-stock`)

    const failed: OrderSagaState = { ...saga, status: 'FAILED', version: saga.version + 1 }
    await saveState(failed)
    return failed
  }
  saga = { ...saga, status: 'PAYMENT_CHARGED', version: saga.version + 1 }
  await saveState(saga)

  // Step 3: Retryable transaction (past pivot -> drive forward, never roll back)
  await participants.scheduleShipping(saga.orderId, `${saga.sagaId}:schedule-shipping`)

  const completed: OrderSagaState = { ...saga, status: 'COMPLETED', version: saga.version + 1 }
  await saveState(completed)
  return completed
}
```

---

## Validation

- **Happy-path test:** verify steps execute in order and persist intermediate states (`STARTED -> STOCK_RESERVED -> PAYMENT_CHARGED -> COMPLETED`).
- **Pivot-failure compensation test:** simulate `chargePayment` returning `{ ok: false }` and assert `releaseStock` is called with a deterministic idempotency key and final status is `FAILED`.
- **Idempotent replay test:** execute `reserveStock` and `releaseStock` twice with the same `idempotencyKey` and assert stock is reserved/released only once.
- **Crash-recovery test:** reload a saga persisted in `STOCK_RESERVED` or `COMPENSATING` and verify a worker resumes cleanly without skipping compensation.

---

## Anti-Patterns

- **Choreography pinball (event spaghetti):** chaining 6+ implicit events across services with no single place to inspect workflow progress or debug stuck orders.
- **God orchestrator:** embedding inventory, pricing, and shipping business rules directly inside the orchestrator instead of delegating to domain services.
- **Non-idempotent compensations:** retrying `ReleaseStock` adds inventory twice and corrupts stock counts.
- **Treating compensation as a DB rollback:** forgetting that other users may have observed intermediate state (lack of isolation — use explicit `PENDING`/`RESERVED` statuses in the UI).
- **No timeout / dead-letter path:** leaving sagas stuck forever when a downstream consumer drops a message.

---

## Checklist

- [ ] A single-DB ACID transaction was ruled out before introducing a distributed Saga.
- [ ] Workflow choice matches complexity (Choreography for decoupled fan-out; Orchestration for stateful multi-step flows; Hybrid when both apply).
- [ ] Every step is classified as compensable, pivot, or retryable.
- [ ] Every command and compensation carries a deterministic idempotency key.
- [ ] Saga state transitions are persisted durably alongside outbox messages.
- [ ] Timeouts, retries, dead-letter handling, and `correlation_id` tracing are implemented.

---

## Source Inspiration

This guide was inspired by:

- [Orquestração e Coreografia de Microsserviços do Jeito Certo! (Guia Completo) — Renato Augusto Tech](https://www.youtube.com/watch?v=wfcEM5GNOaE): framing of orchestration vs choreography trade-offs, distributed saga coordination, and hybrid architectures.

## References

- [Microservices Patterns — Saga Pattern (Chris Richardson)](https://microservices.io/patterns/data/saga.html): foundational reference on choreography vs orchestration sagas and compensating transactions.
- [AWS Prescriptive Guidance — Saga Orchestration & Choreography](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/saga-orchestration.html): operational patterns, pivot transactions, and timeout handling.
