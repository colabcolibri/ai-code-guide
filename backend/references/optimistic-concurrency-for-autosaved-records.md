---
title: "Optimistic Concurrency for Autosaved Records"
domain: backend
category: "concurrency"
status: stable
last_reviewed: 2026-11-12
tags:
  - optimistic-concurrency
  - conflict-detection
  - idempotency
  - batch-writes
  - postgresql
  - supabase
  - rls
  - race-condition
applies_to:
  - "autosaved records edited from several devices or by several people"
  - "batch upserts through PostgREST or an application API"
  - "Supabase / PostgreSQL with row level security"
related:
  - "frontend/references/resilient-autosave-queue-for-long-forms.md"
  - "backend/references/round-trip-budget-for-cross-region-request-paths.md"
  - "database/references/supabase-row-level-security-best-practices.md"
  - "backend/references/concurrent-inventory-reservation.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
  - code-review-reference
intended_agents:
  - backend
  - database
  - code-review
---

# Optimistic Concurrency for Autosaved Records

## Purpose

Use this reference when the same record can be edited from two places: a phone and a laptop, two colleagues in the same organization, or one person with a stale tab. With autosave and "last write wins", the older screen silently overwrites the newer data. Nobody notices until an answer is missing.

The practice is to send, with each write, the **version the screen knew**, compare it on the server, and refuse to overwrite a newer version. The user then chooses which version stays.

## Decision Summary

| Question | Default recommendation |
| -------- | ---------------------- |
| What is the version? | A server-generated `updated_at` (or integer revision) per record |
| Who sets it? | The server on every write; the client never invents it |
| What does the client send? | `baseVersion` per item: a value, `null` (expected not to exist), or *absent* (do not check) |
| What does a conflict do? | Nothing is written; the server returns the current version |
| Who decides? | The user: keep mine, or use the saved one |
| Is the same value a conflict? | No. A retry that repeats an already-saved value is success |
| Is this enough for exact atomicity? | No. Read-then-write has a small window; use a conditional write when it matters |

## When To Use

- autosaved records with more than one possible editor;
- offline or backup restore flows that replay old drafts;
- batch endpoints where one conflicting item must not block the others.

It is unnecessary for single-owner data that is never edited from two places.

## Mental Model

```mermaid
sequenceDiagram
    participant A as Device A
    participant S as Server
    participant B as Device B
    A->>S: save answer (base = v1)
    S-->>A: ok, version v2
    B->>S: save answer (base = v1)
    Note over S: stored v2 is newer than base v1
    S-->>B: conflict, current = A's value (v2)
    B->>B: ask: keep mine or use saved
    B->>S: keep mine (base = v2)
    S-->>B: ok, version v3
```

## Recommended Practice

- Return the new version for every item written, so the next write uses it.
- Treat the three `baseVersion` states explicitly:
  - a timestamp: reject if the stored version is newer;
  - `null`: the client believed there was no row; reject if one exists with a **different value**;
  - absent: skip the check (old drafts that never had a version).
- **Equal-value rule.** A request can succeed and its response get lost. The client retries with the old base. If the stored value equals the incoming value, report success and return the stored version instead of a conflict.
- Make conflicts **per item**. In a batch, a conflicting item is returned with the current value, and the rest are written.
- Keep validation errors separate from conflicts. Validation rejects an item as invalid. A conflict is valid data against a newer version.
- Let the client keep the conflicting local value out of the send queue until the user decides, and keep it in the local backup so a reload offers the choice again.
- Offer two clear actions: **use the saved version** (adopt server data, discard mine) and **keep mine** (resend with the current version as the base).
- Compare timestamps as parsed instants, not strings, and tolerate precision differences between database and client.

## Implementation Pattern

Contract:

```ts
type Item =
  | { id: string; kind: 'save'; value: unknown; baseVersion?: string | null }
  | { id: string; kind: 'clear'; baseVersion?: string | null }

type Result =
  | {
      ok: true
      saved: Record<string, string | null> // new version per written id
      rejected: Record<string, string>     // invalid items, with reason
      conflicts: Record<string, { value: unknown; version: string | null }>
    }
  | { ok: false; message: string; permanent: boolean }
```

Server handler (one read in parallel with the record check, then one write):

```ts
const [record, current] = await Promise.all([
  db.from('records').select('catalog_version_id, status').eq('id', recordId).maybeSingle(),
  db.from('answers').select('question_id, value, updated_at').eq('record_id', recordId).in('question_id', ids),
])

for (const item of items) {
  const row = currentById.get(item.id)
  if (changedOnServer(row, item.baseVersion)) {
    if (item.kind === 'save' && sameValue(row, item.value)) {
      saved[item.id] = row.updated_at // retry of an already-saved write
      continue
    }
    conflicts[item.id] = { value: row.value, version: row.updated_at }
    continue
  }
  // validate, then queue for the batch write with updated_at = now()
}

function changedOnServer(row, base) {
  if (!row || base === undefined) return false
  if (base === null) return true
  return Date.parse(row.updated_at) > Date.parse(base)
}
```

Closing the race window (when two simultaneous writers are realistic): make the write conditional in one statement, for example an RPC that does `UPDATE ... WHERE id = $1 AND updated_at = $base` or `INSERT ... ON CONFLICT DO UPDATE ... WHERE answers.updated_at <= $base`, and returns which rows were not updated. That removes the read-then-write gap at the cost of a database function.

## Validation

- Server tests with an in-memory fake: normal write, stale base, current base, equal-value retry, `null` base with an existing row, absent base, conflicting `clear`, one conflict plus one good item in a batch, invalid item, closed record, malformed input.
- Client tests: a conflict stops further sending for that item; "keep mine" resends on top of the server version; "use saved" adopts the server value; both clear the conflict.
- Manual check with two sessions or a direct SQL update to simulate "another device": the screen must show both versions and must not overwrite.
- Verify the stored value after each choice.

## Anti-Patterns

- Silent last-write-wins on autosaved data with several editors.
- A client-generated version or a client clock as the source of truth.
- Treating a retry of the same value as a conflict.
- Failing the whole batch because one item conflicts.
- Resolving conflicts by always preferring the server (loses typed text) or always the client (loses another person's work).
- Comparing timestamps as strings.
- Claiming the check is atomic when it is read-then-write.
- Putting the conflict UI only in memory so a reload loses the decision.

## Checklist

- [ ] Every write returns a server-generated version per item.
- [ ] The client sends `baseVersion` and handles value, `null`, and absent.
- [ ] Equal-value retries succeed.
- [ ] Conflicts are per item and return the current value.
- [ ] Validation errors and conflicts are separate outcomes.
- [ ] The user chooses between "use saved" and "keep mine".
- [ ] A pending conflict survives a reload (local backup).
- [ ] Tests cover the cases in Validation.
- [ ] The residual race window is documented, or closed with a conditional write.

## References

- [PostgreSQL: INSERT ... ON CONFLICT](https://www.postgresql.org/docs/current/sql-insert.html)
- [PostgreSQL: Explicit Locking](https://www.postgresql.org/docs/current/explicit-locking.html)
- [RFC 9110: Conditional Requests](https://www.rfc-editor.org/rfc/rfc9110#name-conditional-requests)

## Source Inspiration

This guide was inspired by:

- A multi-member organization filling one shared questionnaire from several devices, plus a local-backup restore that replayed older drafts. Conflict detection per answer, with an equal-value retry rule, prevented overwrites in tests that changed the row directly in the database.

## Local Notes

- The shipped version uses read-then-write (two calls). Two writes in the same instant can still slip through; a conditional-write function is the known next step if it ever matters.
