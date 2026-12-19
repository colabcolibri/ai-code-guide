---
title: "Concurrent Inventory Reservation"
domain: backend
category: "concurrency"
status: draft
last_reviewed: 2026-10-14
tags: [concurrency, inventory, reservation, idempotency, transactions, system-design]
applies_to: ["ticketing systems", "limited-inventory commerce", "seat reservation"]
related:
  - "architecture/references/dual-write-and-transactional-outbox.md"
intended_use: [human-reference, agent-reference, implementation-reference, code-review-reference]
intended_agents: [backend, database, architecture, code-review]
---

# Concurrent Inventory Reservation

## Purpose

Prevent overselling when many users try to reserve the same scarce resource at once. The design must define ownership, expiration, retries, payment interaction, and what happens when a reservation fails.

## Decision Summary

- Keep the authoritative availability decision inside a transactional boundary.
- Use an atomic conditional update or row-level lock for the resource being reserved.
- Create a reservation with an expiration time before starting slow external work.
- Make retries idempotent with a client or command idempotency key.
- Release expired reservations through a reliable, observable worker; never rely only on in-memory timers.

## Example

```sql
UPDATE seats
SET status = 'held', hold_id = :hold_id, hold_expires_at = :expires_at
WHERE seat_id = :seat_id
  AND status = 'available';
```

Require exactly one affected row before confirming the hold. Payment and external notifications should not hold a database lock; use a state machine such as `available -> held -> sold` with explicit expiry and compensation paths.

## Validation

Run concurrent reservation tests, client retries, worker duplication, payment timeout, process crash, clock skew, expiry races, and database failover. Verify that at most one reservation succeeds and that abandoned holds become available again.

## Anti-Patterns

- Reading availability and writing the reservation as separate non-atomic operations.
- Holding a database transaction open while calling a payment provider.
- Trusting client-side timers to release inventory.
- Retrying a reservation without an idempotency key.

## Source Inspiration

This guide was inspired by:

- [ARQUITETANDO O TICKETMASTER NA PRÁTICA | SYSTEM DESIGN](https://www.youtube.com/watch?v=3XSijmIZxXU): scarce inventory, concurrency, reservation state, and high-demand system design.

## References

- [Avoiding Dual Write with the Transactional Outbox](../../architecture/references/dual-write-and-transactional-outbox.md)
