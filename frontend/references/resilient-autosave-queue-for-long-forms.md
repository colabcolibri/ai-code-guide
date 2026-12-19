---
title: "Resilient Autosave Queue for Long Forms"
domain: frontend
category: "forms"
status: stable
last_reviewed: 2026-11-12
tags:
  - autosave
  - debounce
  - offline
  - retry-backoff
  - nextjs
  - server-actions
  - data-loss
  - performance
applies_to:
  - "long multi-step forms and questionnaires"
  - "React and Next.js apps using Server Actions or fetch"
  - "unreliable networks and slow backends"
related:
  - "backend/references/optimistic-concurrency-for-autosaved-records.md"
  - "frontend/references/client-side-step-navigation-in-server-rendered-routes.md"
  - "backend/references/round-trip-budget-for-cross-region-request-paths.md"
  - "frontend/references/nextjs-app-router-server-first.md"
  - "testing/references/verifying-authenticated-flows-in-a-real-browser-against-a-local-stack.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
  - code-review-reference
  - troubleshooting-reference
intended_agents:
  - frontend
  - backend
  - code-review
---

# Resilient Autosave Queue for Long Forms

## Purpose

Use this reference when a form saves automatically and users report "it hangs", "my answer was only half saved", or "it lost what I typed after a refresh". The usual cause is not one bug. It is an autosave that fires too often, costs too much per save, blocks navigation while pending, and keeps its state inside a component that disappears.

The practice is a small **save queue** that lives outside the UI tree, sends one batch at a time, saves on pauses instead of on every change, survives navigation and offline periods, and never retries in a tight loop.

## Decision Summary

| Concern | Default recommendation |
| ------- | ---------------------- |
| When to save text | After a pause (about 4 s), on blur, on navigation, on tab hide, and at most every ~20 s while typing |
| When to save a choice (radio, select) | After a short coalescing delay (about 250 ms) |
| Concurrency | One request in flight; edits made meanwhile go in the next batch |
| Payload | Only what differs from the last confirmed server state, all pending items in one batch |
| Where the queue lives | Outside components (module singleton per entity), never on the server |
| Failure with connection | Retry with growing delay (2, 5, 15, 30 s) |
| No connection | Do not try; keep the data and send when the connection returns |
| Permanent failure (closed, invalid) | Do not retry; show the reason |
| Reload or crash | Warn on leave, and restore a local backup |
| Navigation | Send the queue before leaving; never disable controls while saving |

## When To Use

Use it when:

- the form has many fields or steps and answers are valuable;
- each save costs more than a few milliseconds (remote database, server actions);
- users may have slow, flaky, or offline connections;
- several people can edit the same record (pair with optimistic concurrency).

A short form with one submit button does not need this.

## Mental Model

```mermaid
stateDiagram-v2
    [*] --> Clean
    Clean --> Dirty: edit (register item)
    Dirty --> Dirty: edit again (reset idle timer, keep max-wait)
    Dirty --> Sending: idle timer / blur / navigate / tab hide
    Sending --> Clean: ok and nothing newer
    Sending --> Dirty: ok but newer edits exist
    Sending --> Backoff: network failure
    Backoff --> Sending: delay elapsed and online
    Sending --> Clean: permanent failure (drop and show reason)
    Dirty --> Paused: offline
    Backoff --> Paused: offline
    Paused --> Sending: online again
```

Each edit gets a version number. A confirmed save only clears an item if its version did not change while the request was in flight.

## Recommended Practice

- **Save from events, not from effects.** An effect that depends on the state a save changes can re-trigger itself. Register edits in event handlers and let the queue own timing.
- **Make the debounce larger than the save.** If a save takes 2.5 s and the idle delay is 2.5 s, a slow typist generates a save per pause, and requests stack up. Use at least 4 s, and scale it with the last save duration (for example twice the last duration, capped).
- **Cap latency with a max-wait**, but do not reuse that deadline for retries.
- **Batch.** One request carries every pending item. Fewer requests also means fewer round trips.
- **Deduplicate against the last confirmed state.** Re-selecting the same option is not a save.
- **Do not block the UI on "saving".** Disabling "Next" while pending creates dead clicks (blur starts a save, the button disables before mouseup). Let the navigation link flush the queue and then go, and stay if it fails.
- **Own state outside components.** A queue created per component dies when the user moves to the next question. Keep one queue per entity at module level.
- **Never share the queue across server requests.** In SSR, return a throwaway instance so user data never sits in module memory on the server.
- **Seed once, never overwrite.** Server props may be stale relative to unsaved local edits. Only seed a field the queue has never seen.
- **Guard leaving.** Add a `beforeunload` guard while anything is pending, and flush on `visibilitychange` to `hidden` (common on mobile).
- **Back up locally.** Persist pending items (with the version they were based on) to `localStorage`, validate on read, expire after days, and restore after hydration in an effect to avoid hydration mismatch.
- **Tell the truth in the UI.** Show `Saving…`, `Saved at 14:32`, `No connection. Your answers are kept on this device and will be saved when the connection returns`, or the error.

## Implementation Pattern

```ts
type Pending = { kind: 'save'; value: unknown } | { kind: 'clear' }
type Item = { id: string } & Pending

function createSaveQueue(opts: {
  send: (items: Item[]) => Promise<Result>
  idleMs?: number      // 4000
  choiceMs?: number    // 250
  maxWaitMs?: number   // 20000
  backoffMs?: number[] // [2000, 5000, 15000, 30000]
}) {
  const dirty = new Map<string, { pending: Pending; version: number }>()
  let inFlight: Promise<void> | null = null
  let offline = false
  // register(id, pending, 'choice' | 'text') -> schedule
  // flush() -> send now; resolves true only if nothing is left
  // setOnline(bool) -> pause or resume
  // exportPending()/restore() -> local backup
  // subscribe()/getState() -> for useSyncExternalStore
  return { /* ... */ }
}
```

Core rules inside `send` handling:

```ts
// on success: clear only items whose version did not change while sending
for (const item of batch) {
  if (dirty.get(item.id)?.version === item.version) dirty.delete(item.id)
}
if (dirty.size > 0) schedule(idleDelay()) // newer edits: next batch, not immediate

// on network failure: growing delay, and reset the max-wait window
maxWaitDeadline = null            // otherwise a long offline period yields delay 0
if (!offline) schedule(backoff[Math.min(attempt++, backoff.length - 1)])
```

UI hook: read status with `useSyncExternalStore(queue.subscribe, queue.getState)`. Controls call `queue.register(...)` and `queue.flush()` on blur.

Navigation wrapper:

```tsx
onClick={async (event) => {
  if (!queue.hasPending()) return
  event.preventDefault()
  if (await queue.flush()) router.push(href) // stay on failure
}}
```

## Validation

Unit-test the queue with fake timers:

- slow typing with pauses shorter than the idle delay sends nothing until the pause;
- continuous typing still sends within the max-wait;
- two choices clicked quickly go in one batch;
- an unchanged value is not sent;
- edits during an in-flight request go in the next batch and are not lost;
- network failure retries after 2 s, then 5 s, and never in a tight loop;
- after a long offline period, the first retry still waits (regression for the zero-delay bug);
- permanent failure is not retried;
- restore does not overwrite edits made this session.

Then verify in a browser with request counting (see the testing guide): a choice produces exactly one action after the coalescing delay, offline produces zero requests and a message, going online sends one, and a reload with pending data restores and sends it.

In production, watch writes per user per hour. A healthy fill is tens, not hundreds.

## Anti-Patterns

- Autosave inside an effect that depends on the state the save updates.
- Idle delay shorter than the typical save duration.
- Disabling navigation while a save is pending.
- One queue per component instance.
- A module-level queue that also runs during server rendering.
- Reusing the typing max-wait deadline for retries.
- Retrying permanent failures forever.
- Overwriting local unsaved values with stale server props.
- Telling the user "Saved" when the data is only in the queue.
- Restoring a local backup during render (hydration mismatch).

## Checklist

- [ ] Saves are triggered by events and owned by one queue.
- [ ] Idle delay is at least about 4 s and scales with save duration.
- [ ] One request in flight; pending items go in one batch.
- [ ] Unchanged values are not sent.
- [ ] Navigation flushes the queue; controls are not disabled while pending.
- [ ] The queue survives navigation and is never shared on the server.
- [ ] Offline pauses sending and resumes on reconnect.
- [ ] Retry delay grows and never drops to zero.
- [ ] `beforeunload` and `visibilitychange` are handled.
- [ ] A versioned local backup is restored after hydration.
- [ ] Status text distinguishes saving, saved at a time, offline, and error.
- [ ] Fake-timer tests cover the cases above.

## References

- [MDN: `beforeunload` event](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event)
- [MDN: `visibilitychange` event](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event)
- [MDN: `Navigator.onLine`](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/onLine)
- [React: `useSyncExternalStore`](https://react.dev/reference/react/useSyncExternalStore)

## Source Inspiration

This guide was inspired by:

- A production report of a long questionnaire that "hangs" and loses part of an answer. Logs showed hundreds of saves per user for a few dozen answers: a 2.5 s idle delay against a roughly 2.5 s save, on a runtime that serializes server actions and navigations in one client queue.

## Local Notes

- In Next.js, Server Actions and router navigations share a client-side queue. A backlog of saves therefore delays the next page, which users read as "the site is stuck".
