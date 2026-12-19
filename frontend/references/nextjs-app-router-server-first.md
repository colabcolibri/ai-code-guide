---
title: "Next.js App Router: Server-First Architecture"
domain: frontend
category: "component-design"
status: stable
last_reviewed: 2026-10-21
tags:
  - nextjs
  - app-router
  - react-server-components
  - rsc
  - server-actions
  - data-fetching
  - caching
  - performance
applies_to:
  - "Next.js App Router"
  - "React Server Components"
  - "server-rendered React applications"
related:
  - "frontend/references/authenticated-app-router-link-prefetch-best-practices.md"
intended_use:
  - human-reference
  - agent-reference
  - implementation-reference
  - code-review-reference
intended_agents:
  - frontend
  - architecture
  - code-review
---

# Next.js App Router: Server-First Architecture

## Purpose

Use this guide to build a real Next.js App Router application rather than a client-side React SPA hosted by Next.js. The default is to render and fetch on the server; client JavaScript is added only at the small, interactive boundaries that need it.

This reduces client bundle size and keeps secrets, database access, authorization, and cache policy on the server. It also makes streaming and route-level loading UI part of the normal rendering model.

## Decision Summary

| Concern | Default | Use the client when | Avoid |
| --- | --- | --- | --- |
| Component | Server Component | It needs event handlers, state/effects, or browser APIs | Marking layouts/pages `use client` by default |
| Read data | Fetch directly in the Server Component (or call the database/ORM) | Data must change after initial render without a navigation | Calling an internal Route Handler from a Server Component |
| Mutation | HTML form + Server Action + server validation | Rich optimistic/offline interaction is genuinely needed | A client `onSubmit` + bespoke API for every CRUD form |
| Loading | `loading.tsx` for a route segment; `<Suspense>` for a sub-tree | A small interactive control needs pending feedback | A page-wide `isLoading` state for server work |
| Cache | Declare the desired freshness at the data boundary | A client cache solves a measured client-side problem | Assuming all `fetch` calls are persistent-cache hits |
| Request interception | Narrow `proxy.ts` redirects/rewrites or cheap optimistic checks | — | Treating Proxy as the authorization boundary |

## Mental Model

```mermaid
flowchart LR
  Request[Navigation or form submission] --> Server[Server Components / Server Action]
  Server --> Data[(Database or external API)]
  Server --> RSC[RSC payload + HTML]
  RSC --> Browser[Browser]
  Browser --> Island[Small Client Component]
  Island -->|interaction only| Browser
```

`'use client'` declares a client-module boundary. A file under that boundary and its imports can enter the client bundle, so put it as low in the tree as possible. A Server Component may render a Client Component and pass serializable props to it; a Client Component cannot import a Server Component as ordinary code.

## When To Use

This architecture is a strong default for applications with authenticated pages, database-backed content, CMS data, search-engine-visible pages, and conventional create/update/delete flows.

Use React + Vite instead when the product is intentionally a browser-only application and server rendering, server-side data access, streaming, and framework cache/revalidation are not useful. A separate API can still support that application.

Do not make the decision from a directory name alone. Next.js is still a reasonable choice for a mostly interactive product when its server rendering, routing, image handling, or deployment model has a concrete value.

## Implementation Pattern

### 1. Keep pages and data access on the server

`page.tsx` and `layout.tsx` are Server Components by default. Fetch in the component that consumes the data, or call a server-only data module directly. Do not add an HTTP hop to your own `app/api/*` route just to call it from a Server Component.

```tsx
// app/products/page.tsx -- Server Component
import { ProductGrid } from './product-grid'

export default async function ProductsPage() {
  const response = await fetch('https://catalog.example.com/products', {
    next: { revalidate: 300, tags: ['products'] },
  })

  if (!response.ok) throw new Error('Could not load products')

  return <ProductGrid products={await response.json()} />
}
```

For a database or ORM, import a server-only query module instead. Add `import 'server-only'` to modules that must never be imported into the client graph.

### 2. Make cache semantics explicit

Current Next.js documentation treats `fetch` as uncached by default. It extends the native API so the server can use the persistent Data Cache when asked. Choose one policy per read:

```ts
// Public, slow-changing data: cache and refresh at most every five minutes.
fetch(url, { next: { revalidate: 300, tags: ['products'] } })

// Per-user or always-fresh data: never store it in the Data Cache.
fetch(url, { cache: 'no-store' })

// Data that may be cached indefinitely until explicitly invalidated.
fetch(url, { cache: 'force-cache', next: { tags: ['categories'] } })
```

After a mutation, invalidate the affected tag or path from the Server Action. On Next.js versions using Cache Components, prefer the newer `use cache` / `cacheLife` model where enabled; do not mix models without checking the versioned documentation.

```ts
import { revalidateTag } from 'next/cache'

revalidateTag('products', 'max')
```

Identical `fetch` calls within a render are memoized. For non-`fetch` I/O that can be repeated in one request, use `React.cache`; it deduplicates only within that request, not across users or requests.

### 3. Add client islands, not client pages

Use a Client Component for state, an event handler, `useEffect`, `localStorage`, geolocation, drag-and-drop, or another browser API. Pass plain data from the server and keep the boundary narrow.

```tsx
// app/products/add-to-cart.tsx
'use client'

import { useState } from 'react'

export function AddToCart({ productId }: { productId: string }) {
  const [quantity, setQuantity] = useState(1)
  return (
    <div>
      <button onClick={() => setQuantity((value) => value + 1)}>+</button>
      <span>{quantity}</span>
      <button type="button">Add to cart</button>
    </div>
  )
}
```

The server page can render `<AddToCart productId={product.id} />`. Do not pass functions, database clients, class instances, or secrets across this boundary: Client Component props must be serializable.

### 4. Use progressive forms and Server Actions

Use a Server Action as the `action` of a native form. Validate every value on the server with the project schema library (Zod, Yup, Joi, or equivalent), authorize the actor, perform the mutation, and revalidate the affected view.

```tsx
// app/products/new/actions.ts
'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createProduct } from '@/lib/products'

const productSchema = z.object({ name: z.string().min(1).max(120) })

export async function createProductAction(formData: FormData) {
  const input = productSchema.safeParse({ name: formData.get('name') })
  if (!input.success) return { ok: false, errors: input.error.flatten().fieldErrors }

  // Authenticate and authorize here; never trust fields from FormData.
  await createProduct(input.data)
  revalidatePath('/products')
  return { ok: true }
}
```

```tsx
// app/products/new/page.tsx -- still a Server Component
import { createProductAction } from './actions'

export default function NewProductPage() {
  return (
    <form action={createProductAction}>
      <label htmlFor="name">Name</label>
      <input id="name" name="name" required />
      <button type="submit">Create product</button>
    </form>
  )
}
```

If the button needs a pending state or inline action result, make only that form UI a Client Component and use React's `useActionState`. Server-side validation remains mandatory even if client validation is added for usability.

### 5. Stream slow route segments

Place `loading.tsx` beside a route segment for its immediate Suspense fallback. Use an explicit `<Suspense>` boundary when only part of a page is slow, so the shell can render first.

```tsx
// app/dashboard/loading.tsx
export default function Loading() {
  return <DashboardSkeleton />
}
```

```tsx
// app/dashboard/page.tsx
import { Suspense } from 'react'
import { RevenueChart } from './revenue-chart'

export default function DashboardPage() {
  return (
    <main>
      <h1>Dashboard</h1>
      <Suspense fallback={<ChartSkeleton />}>
        <RevenueChart />
      </Suspense>
    </main>
  )
}
```

This does not prohibit local pending UI: use a submit button's `pending` state for a form interaction. The rule is to avoid duplicating route-level server loading as a client state machine.

### 6. Treat `proxy.ts` as a narrow request boundary

In Next.js 16, `middleware.ts` was renamed to `proxy.ts`. It can redirect, rewrite, set headers, and do cheap optimistic checks before a route renders. Use a matcher to exclude assets and make the code fast.

```ts
// proxy.ts
import { NextResponse, type NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  const hasSessionHint = request.cookies.has('session')
  if (!hasSessionHint && request.nextUrl.pathname.startsWith('/dashboard')) {
    return NextResponse.redirect(new URL('/sign-in', request.url))
  }
  return NextResponse.next()
}

export const config = { matcher: ['/dashboard/:path*'] }
```

Proxy is not a substitute for authorization. Check the authenticated user and permissions again in each server-side page, action, Route Handler, or data-access function that exposes protected data. Do not assume it always runs at an Edge runtime: runtime support and hosting behavior are version- and platform-dependent.

## Client Cache Libraries: A Decision Rule

Do not install SWR or TanStack Query by reflex. Start with Server Component reads, forms/Server Actions, cache/revalidation, and `router.refresh()` where they fit. Add a client cache when the product has a measured need for frequent client-side refetching, polling, realtime synchronization, infinite scrolling, offline behavior, optimistic reconciliation across many widgets, or an established client-data architecture.

The library is not inherently opposed to RSC; the mistake is using it for initial data that the server already had available, then shipping the loading waterfall and cache machinery to the browser unnecessarily.

## Validation

1. Inspect the route tree: pages and layouts should not have `'use client'` unless they directly need client capabilities.
2. Inspect the production bundle with the project's bundle-analysis workflow. Moving a provider or library behind a lower client boundary should reduce affected client JavaScript.
3. In browser DevTools, hard-load a slow page. Confirm the route shell or `loading.tsx` appears before slow content where streaming is intended.
4. Submit a form with JavaScript enabled and, where applicable, disabled. Confirm server validation rejects malformed and unauthorized input in both cases.
5. Change a product, then confirm the affected path/tag shows fresh data without relying on a full browser reload.
6. Test a protected URL directly, not only navigation through `proxy.ts`; verify the server-side authorization check denies an unauthorized actor.
7. Test cache behavior in a production build. Development HMR may retain fetch responses differently from production.

## Anti-Patterns

| Anti-pattern | Why it fails | Prefer |
| --- | --- | --- |
| `'use client'` in `layout.tsx` to use one hook | Pulls its descendant module graph toward the client boundary | Extract one small client provider or control |
| Server Component calling `/api/products` | Adds an unnecessary server-to-server HTTP request | Call the data function directly |
| Client `useEffect` for initial page data | Ships a loading waterfall and often duplicate cache state | Fetch in the Server Component |
| Assuming `fetch` is cached without options | Current defaults and cache models differ by Next.js version/configuration | Declare freshness deliberately |
| Client-only validation | Can be bypassed and cannot authorize | Validate and authorize in the Server Action |
| `proxy.ts` as the sole auth check | Rewrites/redirects do not enforce resource authorization | Enforce authorization at the data/action boundary |
| Global spinner state for navigation | Reimplements route-level Suspense poorly | `loading.tsx` and focused `<Suspense>` boundaries |
| Styling rule as architecture | A CSS library does not decide RSC quality | Choose styling by team/design needs; verify SSR support if using CSS-in-JS |

## Checklist

- [ ] Pages, layouts, and data modules are server-first by default.
- [ ] Every `'use client'` file has a stated need: interaction, state/effect, or browser API.
- [ ] Client boundaries are leaf-level or otherwise deliberately narrow.
- [ ] Server Components call data modules directly instead of internal Route Handlers.
- [ ] Each server read has intentional cache/freshness semantics.
- [ ] Mutations validate and authorize on the server, then revalidate the relevant data.
- [ ] Route loading uses `loading.tsx`; sub-tree loading uses `<Suspense>`.
- [ ] `proxy.ts` is fast, narrowly matched, and never the only authorization control.
- [ ] Production behavior, streaming, and protected direct URLs have been tested.

## References

- [Next.js: Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js: `use client`](https://nextjs.org/docs/app/api-reference/directives/use-client)
- [Next.js: Fetching Data](https://nextjs.org/docs/app/getting-started/fetching-data)
- [Next.js: `fetch`](https://nextjs.org/docs/app/api-reference/functions/fetch)
- [Next.js: Forms and Server Actions](https://nextjs.org/docs/app/guides/forms)
- [Next.js: `proxy.ts`](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [Next.js: Production Checklist](https://nextjs.org/docs/app/guides/production-checklist)

## Source Inspiration

This guide was inspired by notes advocating intentional, server-first use of Next.js rather than using it solely as a router around a client-side SPA.
