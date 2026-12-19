---
name: frontend-nextjs
description: Architect fast, resilient React and Next.js App Router applications. Use when deciding Server vs Client Component boundaries, preventing authenticated dashboard link-prefetch storms, building multi-step wizards without unnecessary server round trips, or designing resilient autosave queues for long forms.
---

# Frontend & Next.js Engineering

Decision router and patterns for Server-First Next.js App Router architecture, navigation performance, and resilient client-side form UX.

## Core Principles

1. **Server-first by default:** keep data fetching, authorization checks, and heavy dependencies in Server Components; push `'use client'` strictly to interactive leaves.
2. **Protect authenticated routes from prefetch storms:** Next.js viewport `<Link>` prefetching can flood authenticated dashboards with RSC requests — centralize link behavior in one wrapper and measure in production.
3. **Avoid server round trips for pure UI state:** when a multi-step wizard already has its catalog/data loaded, switch steps client-side while keeping the URL in sync, hitting the server only on real stage transitions.
4. **Never lose user work in long forms:** use an idle-debounced autosave queue with one request in flight, batching, offline pause, backoff, local backup, and flush-on-leave.

---

## Selective Reading (Open Only What You Need)

| Problem / Frontend Task | Read |
| ----------------------- | ---- |
| RSC vs Client boundaries, Server Actions, caching, streaming, `proxy.ts` | [references/nextjs-app-router-server-first.md](references/nextjs-app-router-server-first.md) |
| High RSC traffic on authenticated dashboards from `<Link>` viewport prefetch | [references/authenticated-app-router-link-prefetch-best-practices.md](references/authenticated-app-router-link-prefetch-best-practices.md) |
| Slow step-to-step navigation in server-rendered multi-step forms/wizards | [references/client-side-step-navigation-in-server-rendered-routes.md](references/client-side-step-navigation-in-server-rendered-routes.md) |
| Autosave race conditions, lost edits, offline handling in long forms | [references/resilient-autosave-queue-for-long-forms.md](references/resilient-autosave-queue-for-long-forms.md) |

---

## Decision Matrix

| Situation | Default Recommendation |
| --------- | ---------------------- |
| Rendering data with no client interactivity | Server Component (no `'use client'`) |
| Links inside authenticated dashboards/tables/sidebars | Centralized link wrapper with `prefetch={false}` (or hover-only) |
| Switching tabs/steps when data is already hydrated | Client-side state + URL sync (`history.replaceState` / shallow query); server call only on real stage change |
| Long multi-field forms | Idle-debounced autosave queue (1 in-flight request + local backup + optimistic version check) |
| Data mutations from forms/buttons | Server Actions (with server-side Zod validation + auth check) + targeted revalidation |

---

## Workflows

### When building a new Next.js App Router page
1. Fetch initial data in the Server Component page; stream slow secondary panels with `<Suspense>` (`references/nextjs-app-router-server-first.md`).
2. Pass only minimal, serializable props to `'use client'` leaf components.
3. Use your centralized authenticated link component so sidebars and tables never fire dozens of viewport prefetches (`references/authenticated-app-router-link-prefetch-best-practices.md`).

### When building a long or multi-step form
1. If all step schemas/options are already loaded on the page, handle step switching client-side with URL sync (`references/client-side-step-navigation-in-server-rendered-routes.md`).
2. Wire an autosave queue with: idle debounce, max 1 in-flight request, dirty-field batching, `localStorage` backup, offline pause/resume, exponential backoff, and flush on `pagehide`/`visibilitychange` (`references/resilient-autosave-queue-for-long-forms.md`).
3. Pair with backend optimistic concurrency (`../backend/references/optimistic-concurrency-for-autosaved-records.md`) so two open tabs never silently clobber each other.

---

## Red Flags (Anti-Patterns to Catch Immediately)

- **Putting `'use client'` at the top of a page or dashboard layout:** ships server-only code/data-fetching logic to the browser and creates client waterfalls.
- **Uncontrolled `<Link>` prefetch in authenticated tables:** 50 visible rows = 50 background RSC requests per scroll.
- **Firing a `fetch` per keystroke in autosave:** causes out-of-order writes, runaway server load, and lost edits.
- **Full server navigation (`router.push`) just to switch a wizard step** when all data is already on screen.
- **Client-only validation or permission checks** without repeating them in the Server Action / API route.

---

## Frontend Review Checklist

- [ ] `'use client'` is restricted to interactive leaves, not entire layouts/pages.
- [ ] Authenticated lists/sidebars do not trigger unbounded viewport RSC prefetches.
- [ ] Long forms protect against concurrent saves, offline drops, and accidental tab closure.
- [ ] Every mutation validates input and authorization on the server.
- [ ] Reusable UI shells follow [`../templates/README.md`](../templates/README.md) when packaged as templates.
