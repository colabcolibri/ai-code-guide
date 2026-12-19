---
title: "Measuring Request Cost From Backend Logs"
domain: devops
category: "observability"
status: stable
last_reviewed: 2026-11-12
tags:
  - observability
  - supabase
  - logs
  - baseline
  - alerting
  - performance
  - round-trips
applies_to:
  - "Supabase projects (edge, auth, and database logs)"
  - "before/after validation of performance work"
  - "detecting runaway clients"
related:
  - "backend/references/round-trip-budget-for-cross-region-request-paths.md"
  - "security/references/supabase-jwt-signing-keys-and-local-session-verification.md"
  - "frontend/references/resilient-autosave-queue-for-long-forms.md"
  - "frontend/references/authenticated-app-router-link-prefetch-best-practices.md"
intended_use:
  - human-reference
  - agent-reference
  - troubleshooting-reference
  - implementation-reference
intended_agents:
  - devops
  - backend
  - database
---

# Measuring Request Cost From Backend Logs

## Purpose

Use this reference when someone says "it feels faster" or "it feels stuck" and you need numbers. The backend logs already record every call a user makes. Grouping them by user, minute, endpoint, and token algorithm answers most performance questions without adding tooling: how many calls does a save or a page cost, which calls repeat, and did the last change help.

## Decision Summary

| Question | Measure |
| -------- | ------- |
| What does one action cost? | Calls grouped in a 3 to 5 second window around the action |
| Where does traffic go? | Calls by method and path for one user over a window |
| Is identity checking dominating? | Share of `GET /auth/v1/user` among all calls |
| What signs the tokens? | `algorithm` and `key_id` of authenticated requests |
| Is there a runaway client? | Writes per user per hour, with a threshold |
| Did the change help? | Same query, same user, comparable actions, before and after |
| Is the new code live? | Deployment status for the commit, then a signature call pattern |
| How do we get alerted? | A structured log line when a counter passes a threshold |

## When To Use

- validating a performance or reliability fix;
- investigating a report from a single user or organization;
- checking that a deploy changed behavior;
- setting a baseline before a risky change;
- finding clients that call far more than expected.

## Mental Model

```mermaid
flowchart LR
    A[User action in browser] --> B[Proxy / server render / action]
    B --> C[Auth + REST calls]
    C --> D[(Edge logs)]
    D --> E[Query: group by user, window, path]
    E --> F[Calls per action, share of auth, alg, hourly writes]
    F --> G[Before / after table]
```

The logs show **what the server asked the backend**, not what the browser did. A fast screen can still hide 14 calls, and a slow one can hide a single slow call. Look at both counts and per-call time.

## Recommended Practice

- **Find the user id first**, then filter all logs by that subject. Use the token's `sub` claim recorded in the log.
- **Always bound the window.** Query a specific range, not the default day.
- **Establish a baseline before changing anything.** Save the numbers.
- **Measure calls per action**, not only totals. A save is a few calls in a 3 to 5 s window around the write. A page render is a burst of reads.
- **Check the deploy.** Hosting platforms usually publish a deployment status per commit. Do not attribute a measurement to code that was not live yet.
- **Use signature calls.** Each version of the code leaves a recognizable call pattern. A save that is 3 calls proves the batched path. A navigation that adds no reads proves client-side switching.
- **Check errors in the same window**: 5xx, 401/403, other 4xx.
- **Report what was and was not measured.** A short test session is a spot check, not a benchmark.

## Implementation Pattern

Use the platform's log query tool. The examples use a ClickHouse-style syntax over a unified `logs` table with `log_attributes`.

Calls per minute for one user, with the interesting categories:

```sql
select toStartOfInterval(timestamp, INTERVAL 1 MINUTE) t,
       count() total,
       countIf(log_attributes['request.path'] = '/auth/v1/user') auth_user,
       countIf(log_attributes['request.path'] = '/rest/v1/answers'
               and log_attributes['request.method'] = 'POST') writes,
       round(avg(toUInt32OrZero(log_attributes['response.origin_time']))) avg_ms
from logs
where source = 'edge_logs'
  and log_attributes['request.sb.jwt.authorization.payload.subject'] = '<user id>'
group by t order by t
```

What one save costs (calls grouped by 3 seconds around each write):

```sql
select toStartOfInterval(timestamp, INTERVAL 3 SECOND) t,
       groupArray(concat(log_attributes['request.method'], ' ', log_attributes['request.path'])) calls
from logs
where source = 'edge_logs'
  and log_attributes['request.sb.jwt.authorization.payload.subject'] = '<user id>'
group by t
having countIf(log_attributes['request.method'] = 'POST'
               and log_attributes['request.path'] = '/rest/v1/answers') > 0
order by t
```

Writes per user per hour (runaway detector):

```sql
select log_attributes['request.sb.jwt.authorization.payload.subject'] user_id,
       toStartOfHour(timestamp) hour, count() writes
from logs
where source = 'edge_logs'
  and log_attributes['request.method'] = 'POST'
  and log_attributes['request.path'] = '/rest/v1/answers'
group by user_id, hour
having writes > 150
order by writes desc
```

Algorithm and key in use:

```sql
select log_attributes['request.sb.jwt.authorization.payload.algorithm'] alg,
       log_attributes['request.sb.jwt.authorization.payload.key_id'] kid,
       count() n
from logs
where source = 'edge_logs'
  and log_attributes['request.sb.jwt.authorization.payload.role'] = 'authenticated'
group by alg, kid
```

Deployment status per commit (GitHub):

```bash
gh api repos/<owner>/<repo>/commits/<sha>/status \
  --jq '[.statuses[] | {context, state, description, updated_at}]'
```

### A cheap server-side alarm

Count requests per entity in memory and log one JSON line when a threshold is crossed:

```ts
const WINDOW_MS = 60 * 60 * 1000
const LIMIT = 300 // batches per hour per record

export function recordWriteBatch(recordId: string, items: number, now = Date.now()) {
  const trace = traces.get(recordId) ?? { marks: [], warnedAt: null }
  trace.marks = trace.marks.filter((m) => now - m < WINDOW_MS)
  trace.marks.push(now)
  traces.set(recordId, trace)

  const over = trace.marks.length > LIMIT
  const warned = trace.warnedAt !== null && now - trace.warnedAt < WINDOW_MS
  if (over && !warned) {
    trace.warnedAt = now
    console.warn(JSON.stringify({ event: 'writes.excessive', recordId, batchesLastHour: trace.marks.length, lastBatchItems: items, limit: LIMIT }))
  }
}
```

Log only an opaque id. The counter is per process, so with several instances it undercounts but never overcounts. Treat it as an alarm and use the log query for the exact figure.

## Validation

- The baseline and the "after" use the same user, a comparable action, and the same query.
- The deployment status confirms the code was live during the "after" window.
- Error counts are included.
- The report separates "measured" from "inferred".
- The alarm test: feed more than the limit and expect exactly one warning per hour per entity, containing no personal data.

## Anti-Patterns

- Reading a user's feeling as the result.
- Comparing windows where the new code was not yet deployed.
- Using the default 24 hours and averaging bursts away.
- Counting totals without looking at sequential depth and per-call time.
- Putting emails, names, or content into the alarm log line.
- Treating an in-memory counter as exact.
- Assuming a configuration change took effect without checking the logs (for example, an algorithm change).

## Checklist

- [ ] The user id was found and logs are filtered by it.
- [ ] A baseline was captured before the change.
- [ ] The deploy of the change is confirmed live.
- [ ] Calls per action, identity-call share, and per-call time were measured.
- [ ] Errors in the window were checked.
- [ ] A hourly-writes query or alarm exists for runaway clients.
- [ ] The alarm line contains no personal data.
- [ ] The report states what is not covered.

## References

- [Supabase: Logs](https://supabase.com/docs/guides/telemetry/logs)
- [GitHub REST API: commit statuses](https://docs.github.com/en/rest/commits/statuses)

## Source Inspiration

This guide was inspired by:

- A production investigation of a slow questionnaire where per-user log grouping showed 885 writes for 24 answers, then confirmed the fix with a before/after table (11 to 3 calls per save, zero page renders between steps, a large drop in identity calls).

## Local Notes

- Anonymize the user id when sharing a report. Use a role-based label in write-ups.
