---
title: "Authenticated App Router Link Prefetch Best Practices"
domain: frontend
category: "routing"
status: proven
last_reviewed: 2026-09-22
tags:
  - nextjs
  - app-router
  - prefetch
  - rsc
  - performance
  - routing
  - dashboard
applies_to:
  - "Next.js App Router"
  - "authenticated dashboards"
  - "server-rendered pages that use cookies"
  - "sidebar and card grids with many internal links"
related:
  - "backend/references/request-path-config-cache-best-practices.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
  - code-review-reference
  - troubleshooting-reference
intended_agents:
  - frontend
  - architecture
  - code-review
  - performance
---

# Authenticated App Router Link Prefetch Best Practices

## Purpose

Use this reference when an App Router dashboard feels fine in `next dev` and slow in production, especially when the shell has a large sidebar or a grid of internal links. The default `next/link` viewport prefetch can turn one page view into dozens of authenticated RSC GETs. Each GET re-runs middleware, layouts, and often the destination `page.tsx` loaders.

This is not the same as server-side list prefetch (`initialData` on the **active** route). That pattern avoids a client waterfall. Viewport RSC prefetch of **other** routes multiplies server cost.

## Decision Summary

| Surface | Viewport prefetch | Why |
| ------- | ----------------- | --- |
| Public marketing pages, few links | Default `Link` is fine | Cheap or static RSC |
| Authenticated shell (sidebar, footer, profile) | **Off** | One paint must not fetch every route |
| Card / row links to other authenticated routes | **Off** | N cards × full auth pipeline |
| Same-list pagination that only changes query state | Prefer client state, not a new route GET | Avoid extra RSC for page 2 while still on page 1 |
| Hover / click intent | Allowed | One extra GET matches user intent |
| Active route data | Server loader + `initialData` | Load the page the user asked for |

Default recommendation: one authenticated link wrapper with viewport prefetch disabled. Do not sprinkle `prefetch={false}` across dozens of files.

## When To Use

Use a shared no-viewport-prefetch link when:

- production Network shows many `?_rsc=` (or equivalent RSC) requests on first paint;
- those URLs are **other** routes than the one in the address bar;
- DevTools TTFB of the document is seconds while the database looks idle;
- `next dev` does not reproduce the slowness (dev often skips or weakens viewport prefetch);
- concurrent users are modest (tens of people) but each session emits tens of GETs.

Do not disable all prefetch when:

- links are few and destinations are static/public;
- you measured and the RSC payloads are cached and cheap;
- the slowdown is a single unindexed query on the **active** page (fix that query);
- you need hover prefetch as the product’s main navigation feel and the server can absorb it.

## Mental Model

```mermaid
flowchart TB
  subgraph anti [Anti-pattern]
    Paint[Shell paints]
    Viewport[Every in-viewport Link]
    Burst[N authenticated RSC GETs]
    MW[Middleware getUser + gates]
    Page[Destination page loaders]
    Paint --> Viewport --> Burst --> MW --> Page
  end

  subgraph target [Contract]
    Click[Click or hover]
    One[One GET for that route]
    Click --> One
  end
```

`React.cache()` only deduplicates work **inside one GET**. Twenty prefetches are twenty pipelines.

Capacity sketch:

```text
30 users × 40 RSC ≈ 1200 authenticated GETs in one burst
```

That saturates a small Node instance even when Postgres is idle.

## Recommended Practice

1. Put prefetch policy in one module (boolean constant, named for authenticated app navigation).
2. Wrap `next/link` once. The wrapper **forces** the policy so callers cannot pass `prefetch={true}` by accident.
3. Use that wrapper for sidebar, chrome, list cards, and primary CTAs inside the authenticated area.
4. Keep raw `next/link` on public pages and isolated design sandboxes.
5. Keep server loaders on the **active** `page.tsx`. Do not move list queries into the root layout “to make the menu faster.”
6. Measure in **production mode** (`next start` or the hosted build), logged in, Network filtered for RSC.

## Implementation Pattern

```ts
// lib/navigation/authenticated-link-prefetch.ts
export const AUTHENTICATED_APP_LINK_PREFETCH = false
```

```tsx
// components/authenticated-app-link.tsx
'use client'

import Link from 'next/link'
import type { ComponentProps } from 'react'
import { AUTHENTICATED_APP_LINK_PREFETCH } from '@/lib/navigation/authenticated-link-prefetch'

export function AuthenticatedAppLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} prefetch={AUTHENTICATED_APP_LINK_PREFETCH} />
}
```

`prefetch={false}` in current Next.js App Router typically **disables viewport prefetch** and may still prefetch **on hover**. That is the intended trade-off: intent-based, not “prefetch the whole IA.”

Unit-test the wrapper with a mocked `next/link` that exposes `prefetch` (for example `data-prefetch`). Assert it stays `false` even if the caller passes `prefetch`.

## Validation

Production or `next start`, authenticated session:

1. Open a dense dashboard route (sidebar + card grid).
2. Filter Network for `_rsc` or the framework’s RSC query param.
3. **Pass:** zero (or near-zero) RSC to **other** pathnames during load. Wait a few seconds so delayed prefetch would have fired.
4. Count visible internal `href`s. If there are 20+ links and 0 foreign RSC, the policy is working.
5. Click a sidebar item: navigation still works.
6. Optional: hover one item and confirm **at most one** extra RSC for that URL.

Compare cumulative duration on the app origin before vs after. The document TTFB of the **active** page may stay high if SSR itself is slow; that is a different bottleneck.

## Anti-Patterns

| Anti-pattern | Problem | Alternative |
| ------------ | ------- | ----------- |
| Default `Link` in a 15-item sidebar | One view × 15 full SSR/auth pipelines | Authenticated wrapper |
| Default `Link` wrapping every list card | Prefetch N detail pages | Same wrapper |
| Copy-pasting `prefetch={false}` on every call site | Drift; one new `Link` brings the storm back | Single wrapper + policy constant |
| Disabling prefetch and also dropping server `initialData` | Brings back client waterfalls on the active page | Keep loaders on the active route |
| Blaming the database first | Auth/API idle while Node is queued | Split “foreign RSC count” vs “active page TTFB” |
| Measuring only `next dev` | False green | `next start` or production |
| Putting list queries in the root layout | Every navigation pays every list | Layout = chrome identity only |
| CDN/ISR for cookie-authenticated HTML | Wrong lever; pages are dynamic | Cheap per-GET auth + fewer GETs |

## Checklist

- [ ] Production Network: foreign-route RSC on load is not proportional to sidebar/card count.
- [ ] One navigation component owns prefetch policy for the authenticated app.
- [ ] Callers cannot override viewport prefetch on that component.
- [ ] Public `Link` usage is explicit and limited.
- [ ] Active-route server loaders / `initialData` still exist where lists need them.
- [ ] Tests lock the policy boolean and the wrapper.
- [ ] Reviewers reject new in-app `next/link` imports inside the dashboard chrome and card grids.

## Remaining Speed Work (Different Bottlenecks)

After viewport prefetch is gone, remaining slowness is usually:

- TTFB of the **active** document (loaders, sequential `await`, missing `loading.tsx` streaming);
- compute region far from users;
- idle/sleeping small runtimes;
- duplicate session verification on every GET (required by some auth libraries — make extra **business** queries on that path cheap; see related backend cache guide).

Do not “fix” those by turning viewport prefetch back on.

## References

- [Next.js: Link](https://nextjs.org/docs/app/api-reference/components/link)
- [Next.js: Prefetching](https://nextjs.org/docs/app/building-your-application/routing/linking-and-navigating#prefetching)

## Source Inspiration

This guide was inspired by:

- Production measurement of an authenticated App Router dashboard: viewport prefetch of the shell and card grid produced dozens of RSC GETs, multi-second TTFB, and tens of seconds of cumulative origin time, while the database Auth API stayed around a couple of ~200 ms calls. Disabling viewport prefetch on a single authenticated link wrapper dropped foreign-route RSC to zero. Local `next dev` did not show the failure mode.
