---
title: "Client-Side Step Navigation in Server-Rendered Routes"
domain: frontend
category: "routing"
status: stable
last_reviewed: 2026-11-12
tags:
  - nextjs
  - app-router
  - wizard
  - history-replacestate
  - react-context
  - performance
  - progressive-enhancement
applies_to:
  - "Next.js App Router"
  - "multi-step forms, questionnaires, and wizards"
  - "routes whose full item catalog is small enough to ship once"
related:
  - "frontend/references/nextjs-app-router-server-first.md"
  - "frontend/references/authenticated-app-router-link-prefetch-best-practices.md"
  - "frontend/references/resilient-autosave-queue-for-long-forms.md"
  - "backend/references/round-trip-budget-for-cross-region-request-paths.md"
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

# Client-Side Step Navigation in Server-Rendered Routes

## Purpose

Use this reference when moving between the steps of a wizard or questionnaire triggers a full server render each time. If the whole catalog of steps is already on the page, each click can cost many round trips to render content the browser already holds.

Server-first is the right default for data and mutations. This is the narrow exception: **inside one stage that already has all its content, switch steps in the browser** and use the server only when the stage actually changes.

## Decision Summary

| Question | Default recommendation |
| -------- | ---------------------- |
| Is the full step catalog already on the page? | Then switch steps in the browser |
| Where does the current step live? | In a provider (client state), not in the URL |
| How is the URL kept in sync? | `history.replaceState` so reload and sharing still land on the step |
| Back button behavior | Leaves the flow (no history entry per step), unless you explicitly want per-step history |
| What still goes to the server? | Stages with their own content or gates (consent, final review) |
| Anchors | Keep real `href`s so open-in-new-tab and no-JS still work |
| Provider key | Per **stage**, not per step |
| Before a server navigation | Flush pending saves |

## When To Use

- all steps (for example 58 questions) are a few hundred KB or less and already delivered;
- steps are independent enough that rendering them needs no new server data;
- per-step server render costs several sequential calls;
- answers are saved in the background (see the autosave guide).

Do not use it when each step needs fresh server data, when the catalog is large and paged, or when steps have per-step authorization that must be re-checked on the server.

## Mental Model

```mermaid
flowchart LR
    subgraph Server["Server render (once per stage)"]
        P[page.tsx loads catalog + answers] --> SH[Shell with all steps]
    end
    subgraph Browser["Browser"]
        SH --> CTX[Provider: stage key, current step]
        CTX --> UI[Step UI]
        UI -- "click next" --> CTX
        CTX -- "replaceState(url)" --> URL[(address bar)]
    end
    UI -- "stage change (consent, review)" --> Server
```

## Recommended Practice

- Ship the whole catalog once, and derive the current step from provider state.
- Key the providers (answers, current step) by **stage** such as `consent | steps | review`. Keying by step would reset state on every click.
- Initialize the provider from the server-resolved URL on first render. After that, state wins; the server props are only the starting point.
- Update the address bar with `history.replaceState(null, '', href)`. Next.js integrates native `pushState`/`replaceState` calls with its router state.
- Make links real anchors. Intercept plain left clicks and let modified clicks (Ctrl, Cmd, middle) behave normally.
- Derive progress, "next step" targets, and completion banners from client state, so they update immediately instead of at the next server render.
- When leaving the stage for a server route, flush the save queue first so the next render reads current data.
- Keep a stale-data policy: values already known to the client queue beat server props from an earlier render.

## Implementation Pattern

```tsx
'use client'
const Ctx = createContext<Value | null>(null)

export function StepProvider({ steps, initialStepId, children }: Props) {
  const [stepId, setStepId] = useState(initialStepId)
  const goTo = useCallback((id: string, href: string) => {
    setStepId(id)
    window.history.replaceState(null, '', href) // no new history entry
  }, [])
  return <Ctx.Provider value={{ steps, stepId, goTo }}>{children}</Ctx.Provider>
}
```

```tsx
export function StepLink({ stepId, href, ...rest }: Props) {
  const ctx = useContext(Ctx)
  return (
    <Link
      {...rest}
      href={href}
      prefetch={false}
      onClick={(event) => {
        if (event.defaultPrevented || isModified(event) || !ctx) return
        event.preventDefault()
        ctx.goTo(stepId, href)
      }}
    />
  )
}
```

Stage keys:

```tsx
const key = `${entityId}:${stage}` // 'consent' | 'steps' | 'review', never the step id
<AnswersProvider key={key} initial={answers}>
  <StepProvider key={key} steps={steps} initialStepId={stepFromUrl}>
    {children}
  </StepProvider>
</AnswersProvider>
```

Links that must hit the server (consent, review) use a wrapper that flushes pending saves and then calls `router.push`.

## Validation

- In a real browser, wrap `fetch` and count requests while clicking "next" five times. Expect zero page (RSC) requests.
- Reload on a middle step: the URL restores the same step.
- Open a step link in a new tab: it works as a normal page.
- The progress indicator and the "all answered" banner update without a refresh.
- Switch to another group of steps and back: previously entered answers are still there.
- Switching from a server-only stage (consent or review) to a step still uses a server navigation.

## Anti-Patterns

- Keying providers by step id (state resets on every click).
- Deriving the current step from `searchParams` props after the first render.
- `router.push` for every step when the content is already present.
- Removing real `href`s and breaking open-in-new-tab.
- Computing "next step" from server props that are stale after the user answered.
- Switching steps in the browser for a stage whose content is rendered by a different server segment.
- Forgetting to flush pending saves before a server navigation.

## Checklist

- [ ] The full catalog is delivered once.
- [ ] Current step lives in provider state; the URL is updated with `replaceState`.
- [ ] Providers are keyed by stage, not by step.
- [ ] Anchors keep real `href`s and ignore modified clicks.
- [ ] Progress and next-step logic use client state.
- [ ] Server-only stages navigate through the server, after a save flush.
- [ ] A request-count check shows zero page requests between steps.
- [ ] Reload and open-in-new-tab land on the right step.

## References

- [Next.js: Linking and Navigating (native History API)](https://nextjs.org/docs/app/building-your-application/routing/linking-and-navigating)
- [MDN: `History.replaceState()`](https://developer.mozilla.org/en-US/docs/Web/API/History/replaceState)
- [React: Preserving and Resetting State](https://react.dev/learn/preserving-and-resetting-state)

## Source Inspiration

This guide was inspired by:

- A production questionnaire where each question change rendered the whole route on the server (about 14 calls). With the catalog already in the page, switching questions and groups in the browser took that to zero calls, with only the consent and final-review stages remaining on the server.

## Local Notes

- Watch out for secondary fetches that each step can trigger, for example a per-step assistant history. Load them when the panel opens, or they quietly bring the server calls back.
