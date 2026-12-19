---
title: "Event Sourcing: Building Audit-Grade Systems Beyond CRUD"
domain: architecture
category: "event-driven"
status: stable
last_reviewed: 2026-12-19
tags:
  - event-sourcing
  - cqrs
  - event-store
  - projections
  - snapshots
  - optimistic-concurrency
  - audit-trail
  - schema-evolution
applies_to:
  - "Financial ledgers, wallets, inventory, and regulated audit-heavy domains"
  - "Systems requiring full temporal history, time-travel queries, or replayable projections"
related:
  - "architecture/references/cqrs-for-scalable-read-and-write-models.md"
  - "architecture/references/event-driven-architecture-for-scalable-services.md"
  - "architecture/references/dual-write-and-transactional-outbox.md"
  - "general/references/money-without-floating-point-errors.md"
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

# Event Sourcing: Building Audit-Grade Systems Beyond CRUD

## Purpose

In a traditional CRUD system, an `UPDATE` overwrites the previous state — you know *what* the current balance or status is, but you lose *how* and *why* it got there unless you bolt on fragile audit triggers.

**Event Sourcing** stores state changes as an **immutable, append-only sequence of domain events** (an Event Store). Current state is derived by replaying those events in order. Use this guide to decide **when Event Sourcing is worth its operational cost**, how to implement streams, optimistic concurrency, projections, and snapshots, and how to handle schema evolution and privacy laws (LGPD/GDPR).

---

## Decision Summary

| Question | Default recommendation |
| -------- | ---------------------- |
| Should we use Event Sourcing as our default persistence model? | **No.** Use CRUD + audit log for standard domains; reserve Event Sourcing for domains where history *is* the source of truth |
| When does Event Sourcing shine? | Financial ledgers, accounting, wallets, inventory movements, compliance/legal workflows, collaborative undo/time-travel |
| How do we query across aggregates (lists, filters, dashboards)? | Pair Event Sourcing with **CQRS projections** (materialized read tables updated asynchronously from the event stream) |
| How do we prevent concurrent writes to the same aggregate? | **Optimistic concurrency** via a unique `(stream_id, version)` constraint on the event store |
| What if a stream grows to tens of thousands of events? | Persist periodic **snapshots** (e.g., every 100–500 events) and replay only events after the snapshot version |
| How do we change an event's schema over time? | Never mutate stored events; use **upcasting** on read or add new event versions (`v2`) |
| How do we comply with LGPD/GDPR right-to-erasure in an immutable store? | Keep PII out of events (reference an erasable profile table) or use **crypto-shredding** (per-subject encryption key deleted on erasure) |

---

## When To Use

Use Event Sourcing when:
- complete, tamper-evident history of every transition is a core business requirement (ledgers, billing, healthcare, regulated approvals);
- you need **temporal queries** (*"what was the exact state on 2026-03-15 at 14:00?"*) or the ability to build **new read projections retroactively** from historical facts;
- debugging production discrepancies requires replaying exact past inputs.

Do **not** use Event Sourcing when:
- the domain is simple CRUD (user profiles, settings, CMS pages, reference catalogs);
- the team is unfamiliar with eventual consistency, projection rebuilds, and schema upcasting;
- you only need "who edited this last" — a simple append-only audit table on top of CRUD is far cheaper.

---

## Mental Model

```mermaid
flowchart LR
    Cmd[Command: DepositMoney] --> Agg[Rehydrate Aggregate from Stream]
    Agg --> Validate{Invariants OK?}
    Validate -->|No| Err[Reject Command]
    Validate -->|Yes| Append[Append MoneyDeposited v=N+1 to Event Store]
    Append --> Proj1[Projection: Account Balance View]
    Append --> Proj2[Projection: Monthly Statement View]
    Append --> Snap[Optional Snapshot every K events]
```

### Core Building Blocks

1. **Event Store (append-only table):** stores `(stream_id, version, event_type, payload, metadata, occurred_at)` with `UNIQUE (stream_id, version)`.
2. **Aggregate (write model):** loads its event stream, folds events via a pure `apply(state, event)` reducer, validates invariants against the incoming command, and returns new uncommitted events.
3. **Projections (read models / CQRS):** subscribe to the event stream and maintain denormalized query tables optimized for UI lists, search, and reports. Projections are **disposable** — you can drop and rebuild them from event #1 at any time.
4. **Snapshots:** an optimization cache storing `(stream_id, version, state_json)` so rehydration loads the latest snapshot + only newer events.

---

## Recommended Practice

- **Name events as past-tense business facts:** `MoneyDeposited`, `OrderCancelled`, `InvoiceIssued` — never generic `AccountUpdated`.
- **Keep `apply()` 100% pure and deterministic:** never call `Date.now()`, `Math.random()`, or external APIs inside event replay; timestamps and IDs come from the stored event.
- **Enforce stream concurrency in the database:** use `UNIQUE (stream_id, version)` (passing `expectedVersion`) so concurrent commands fail fast with a conflict error instead of silently diverging.
- **Never edit or delete historical events:** correct business mistakes with a new **compensating event** (e.g., `DepositReversed` or `AdjustmentApplied`), just like accounting.
- **Design projections to be idempotent:** track `last_processed_position` (or event ID) per projection so replays never double-count balances or totals.
- **Plan privacy upfront:** never embed raw PII in immutable events unless encrypted with a per-user key (crypto-shredding) or stored by reference in a mutable PII table.

---

## Implementation Pattern

### Append-Only Event Store Schema (PostgreSQL)

```sql
CREATE TABLE domain_events (
  global_position BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stream_id       TEXT        NOT NULL,
  version         INTEGER     NOT NULL,
  event_type      TEXT        NOT NULL,
  payload         JSONB       NOT NULL,
  metadata        JSONB       NOT NULL DEFAULT '{}'::jsonb,
  occurred_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_stream_version UNIQUE (stream_id, version)
);

CREATE INDEX idx_domain_events_stream ON domain_events (stream_id, version);
```

### Pure Aggregate Fold + Optimistic Concurrency (TypeScript)

```ts
export type AccountEvent =
  | { type: 'AccountOpened'; ownerId: string; currency: string; occurredAt: string }
  | { type: 'MoneyDeposited'; amountCents: number; occurredAt: string }
  | { type: 'MoneyWithdrawn'; amountCents: number; occurredAt: string }

export type AccountState = {
  opened: boolean
  balanceCents: number
  version: number
}

export const INITIAL_ACCOUNT: AccountState = {
  opened: false,
  balanceCents: 0,
  version: 0,
}

// Pure reducer: safe to replay 1,000 times with identical output.
export function applyAccountEvent(state: AccountState, event: AccountEvent): AccountState {
  switch (event.type) {
    case 'AccountOpened':
      return { opened: true, balanceCents: 0, version: state.version + 1 }
    case 'MoneyDeposited':
      return { ...state, balanceCents: state.balanceCents + event.amountCents, version: state.version + 1 }
    case 'MoneyWithdrawn':
      return { ...state, balanceCents: state.balanceCents - event.amountCents, version: state.version + 1 }
  }
}

export function rehydrateAccount(events: readonly AccountEvent[], base = INITIAL_ACCOUNT): AccountState {
  return events.reduce(applyAccountEvent, base)
}

export function decideWithdraw(
  state: AccountState,
  amountCents: number,
  nowIso: string
): AccountEvent {
  if (!state.opened) throw new Error('Account is not open')
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error('Invalid amount')
  if (state.balanceCents < amountCents) throw new Error('Insufficient funds')
  return { type: 'MoneyWithdrawn', amountCents, occurredAt: nowIso }
}
```

### Event Upcasting (Non-Breaking Schema Evolution)

```ts
export function upcastEvent(raw: { event_type: string; payload: Record<string, unknown> }) {
  // Example: v1 MoneyDeposited lacked currency; default legacy records to 'BRL'
  if (raw.event_type === 'MoneyDeposited' && !('currency' in raw.payload)) {
    return { ...raw, payload: { ...raw.payload, currency: 'BRL' } }
  }
  return raw
}
```

---

## Validation

- **Deterministic replay test:** rehydrate an aggregate from a sequence of events twice and assert identical state (`Given [events] -> When [command] -> Then [new event or error]`).
- **Optimistic concurrency test:** attempt two concurrent appends with the same `expectedVersion` and assert the second fails on `uq_stream_version`.
- **Snapshot equivalence test:** assert `rehydrate(allEvents)` equals `rehydrate(eventsAfterSnapshot, snapshotState)`.
- **Projection rebuild test:** truncate a read-model table, replay all events from `global_position = 0`, and assert the rebuilt projection matches the live one.

---

## Anti-Patterns

- **Using Event Sourcing everywhere:** applying it to simple CRUD entities adds massive projection and migration overhead for zero business gain.
- **Querying the Event Store directly for UI lists/filters:** scanning JSONB event streams to render a paginated table destroys read performance — build a CQRS projection instead.
- **Mutating or deleting stored events in place:** breaks audit integrity and causes projections to drift from reality.
- **Non-deterministic logic inside `apply()`:** calling `new Date()`, reading external config, or querying another table during replay makes historical state irreproducible.
- **Storing unencrypted PII directly inside immutable events** with no erasure/crypto-shredding plan.
- **Skipping optimistic concurrency (`expectedVersion`):** allows two concurrent withdrawals to both pass the balance check and overdraw the account.

---

## Checklist

- [ ] Event Sourcing is scoped strictly to bounded contexts where immutable history is a real business requirement.
- [ ] Event store enforces `UNIQUE (stream_id, version)` for optimistic concurrency.
- [ ] `apply()` is 100% pure and tested with Given-When-Then replay tests.
- [ ] Read queries use disposable, idempotent CQRS projections (never scanning raw event streams).
- [ ] Long streams have a snapshot strategy; schema changes use upcasting rather than mutating old rows.
- [ ] PII handling (external reference or crypto-shredding) is defined before storing personal data.

---

## Source Inspiration

This guide was inspired by:

- [Event Sourcing: Aprenda a Construir Sistemas que Vão Além do CRUD — Renato Augusto Tech](https://www.youtube.com/watch?v=jzMghF8n26E): practical framing of append-only event stores, rehydration, CQRS projections, snapshots, and when not to use Event Sourcing.

## References

- [Martin Fowler — Event Sourcing](https://martinfowler.com/eaaDev/EventSourcing.html): canonical definition of event-sourced state, temporal queries, and replay.
- [Greg Young — Versioning in an Event Sourced System](https://leanpub.com/esversioning): upcasting, weak schemas, and long-lived stream evolution.
