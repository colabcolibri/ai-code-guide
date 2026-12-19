---
title: "Verifying Authenticated Flows in a Real Browser Against a Local Stack"
domain: testing
category: "e2e-testing"
status: draft
last_reviewed: 2026-11-12
tags:
  - e2e
  - browser-testing
  - supabase
  - otp-login
  - request-counting
  - local-development
applies_to:
  - "apps that sign in with email one-time codes"
  - "Supabase local stack with a local mail catcher"
  - "Next.js dev server and an automated or agent-driven browser"
related:
  - "frontend/references/resilient-autosave-queue-for-long-forms.md"
  - "frontend/references/client-side-step-navigation-in-server-rendered-routes.md"
  - "backend/references/optimistic-concurrency-for-autosaved-records.md"
  - "devops/references/measuring-request-cost-from-backend-logs.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
  - troubleshooting-reference
intended_agents:
  - testing
  - frontend
  - backend
---

# Verifying Authenticated Flows in a Real Browser Against a Local Stack

## Purpose

Use this reference when unit tests pass but you need to see the real behavior: do steps switch without server calls, does offline pause sending, does a conflict show both versions, does a reload restore a draft. These depend on timers, history, storage, network events, and an authenticated session, which unit tests cannot cover well.

The practice is to run the app against a **local** backend stack with seeded demo accounts, sign in through the local mail catcher, and drive the page with scripts that count requests and read the DOM.

## Decision Summary

| Question | Default recommendation |
| -------- | ---------------------- |
| Which environment? | Local dev server and local backend only |
| Which accounts? | Seeded demo accounts, never real users |
| How to sign in with an email code? | Read the code from the local mail catcher's API |
| How to count server calls? | Wrap `window.fetch` and record method, path, and Next.js headers |
| How to simulate another device? | A direct SQL update on the local database |
| How to simulate offline? | Dispatch `offline` and `online` events on `window` |
| How to simulate a crash? | Navigate to the same URL, forcing past the leave-site prompt |
| What if the browser pane is hidden? | Prefer DOM reads and scripts over screenshots |
| After the test? | Restore the seeded data |

## When To Use

- verifying client-side state machines (autosave queue, wizard navigation);
- confirming that a change removed server calls;
- reproducing multi-device conflicts;
- checking restore after reload.

Do not point this at production or at any real account. Do not enter real credentials or personal data.

## Mental Model

```mermaid
sequenceDiagram
    participant T as Test script
    participant B as Browser
    participant A as Local app
    participant M as Local mail catcher
    participant D as Local database
    T->>B: open login, type demo email
    B->>A: request code
    A->>M: send email
    T->>M: read latest message
    T->>B: type code
    T->>B: install fetch counter
    T->>B: drive the flow (clicks, events)
    T->>D: SQL update to simulate another device
    T->>B: read DOM, counters, local storage
    T->>D: verify stored rows, then clean up
```

## Recommended Practice

- Start the dev server bound to localhost on a fixed port, and check it is ready before navigating.
- Find a seeded account that has the state you need (a draft record, an open window). Prefer one with no prior data so cleanup is easy.
- Log in through the real login screen so cookies are real.
- Install the request counter right after login and reset it between scenarios.
- Distinguish request kinds: server actions carry a `next-action` header; page navigations carry an `rsc` header; the rest are API calls.
- Assert on **counts and DOM**, not on screenshots.
- Wait with explicit sleeps matched to the debounce values (for example 150 ms for "nothing yet", then 1.5 s for "saved").
- Verify persistence in the database after UI claims success.
- Remove test rows afterward and stop the dev server.

## Implementation Pattern

Read the one-time code from the local mail catcher (Mailpit or Inbucket style API):

```bash
curl -s "http://127.0.0.1:<mail-port>/api/v1/messages?limit=1" | python3 -c "
import sys, json, re, urllib.request
m = json.load(sys.stdin)['messages'][0]
body = json.load(urllib.request.urlopen(f\"http://127.0.0.1:<mail-port>/api/v1/message/{m['ID']}\"))
print(m['To'][0]['Address'], re.findall(r'\\b\\d{6}\\b', body['Text'])[:1])
"
```

Count requests in the page:

```js
window.__calls = []
const original = window.fetch
window.fetch = function (input, init) {
  const url = typeof input === 'string' ? input : input.url
  const h = new Headers((init && init.headers) || (input && input.headers) || {})
  window.__calls.push({
    method: (init && init.method) || 'GET',
    path: url.replace(location.origin, ''),
    action: h.get('next-action') ? 'ACTION' : '',
    rsc: h.get('rsc') ? 'RSC' : '',
  })
  return original.apply(this, arguments)
}
```

Scenarios (each is a small script run in the page):

```js
// 1) Choice saves once after coalescing; step switch makes no page request
radios[1].click(); await sleep(150)      // expect 0 calls so far
await sleep(1500)                        // expect exactly 1 ACTION
nextLink.click(); await sleep(400)       // expect 0 RSC, new step visible

// 2) Offline pauses sending and keeps data
window.dispatchEvent(new Event('offline'))
radios[2].click(); await sleep(6000)     // expect 0 ACTION, offline message, backup in storage
window.dispatchEvent(new Event('online')); await sleep(1500) // expect 1 ACTION, backup cleared

// 3) Conflict: change the row in SQL, then edit in the UI
// psql: update answers set value = ..., updated_at = now() where ...
radios[1].click()                        // expect a conflict panel with both versions
// click "Use the saved one" or "Keep mine", then check the row in SQL

// 4) Reload with pending data: go offline, edit, navigate to the same URL (force),
//    then expect the draft restored and sent, and the backup cleared
```

## Validation

- Each scenario states an expected count and an expected DOM outcome before running.
- After every scenario with a write, a SQL check shows the stored value.
- No scenario relies on real accounts, secrets, or hosted environments.
- The seeded rows are back to their original state at the end.

## Anti-Patterns

- Testing on production or a shared hosted environment with real accounts.
- Using screenshots as the only evidence while the pane is hidden or off-screen.
- Fixed long sleeps that hide timing bugs, or sleeps shorter than the debounce.
- Not resetting the counter between scenarios.
- Leaving test rows and a running dev server behind.
- Concluding from a dev-mode run alone: development builds double-invoke effects, so confirm counts in a production build when they matter.
- Treating a passing browser session as a benchmark.

## Checklist

- [ ] The app and backend run locally, bound to localhost.
- [ ] A seeded demo account is used.
- [ ] Login goes through the real screen with the code read from the local mail catcher.
- [ ] A fetch counter distinguishes actions, page requests, and API calls.
- [ ] Expected counts are written before each scenario.
- [ ] Persistence is verified in the database.
- [ ] Offline, conflict, and reload-restore scenarios were exercised where relevant.
- [ ] Test data is restored and the dev server is stopped.

## References

- [Supabase: Local development](https://supabase.com/docs/guides/local-development)
- [Mailpit](https://mailpit.axllent.org/)
- [MDN: `online` and `offline` events](https://developer.mozilla.org/en-US/docs/Web/API/Window/offline_event)

## Source Inspiration

This guide was inspired by:

- A browser-driven verification of an autosave queue and in-route navigation against a local Supabase stack, using the local mail catcher for the sign-in code. It exposed a regression (a retry with zero delay after a long offline period) that a unit test then locked.

## Local Notes

- Dev builds run effects twice, which can double a background fetch you will not see in production. Compare against a production build when the exact count matters.
