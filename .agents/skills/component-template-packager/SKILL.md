---
name: component-template-packager
description: >-
  Extracts or creates reusable UI/UX component templates in 00-code-learning/templates/
  with mandatory README, optional fixtures, host adapters, and integration steps.
  Use when packaging a component shell, scaffolding templates/ in 00-code-learning,
  or replicating UI shells (assistant bar, modals, etc.).
---

# Component template packager

## Purpose

Turn a **validated UI/UX pattern** into a **copy-paste template** under `templates/<slug>/`, plus update `templates/README.md` and follow `templates/PADRAO-TEMPLATES-COMPONENTES.md`.

## When to invoke

- User asks to "template", "esqueleto", "replicar componente", "ficha técnica" for UI shells.
- User references `00-code-learning/templates/` or `PADRAO-TEMPLATES-COMPONENTES.md`.
- After shipping a feature like site assistant bar + chat and wanting it in other projects.

## Non-goals

- Do not copy full business logic, CMS content, or secrets.
- Do not set `ready` on Meridian US or write product code in unrelated repos unless explicitly asked.

## Workflow

1. **Read the pattern doc** — `templates/PADRAO-TEMPLATES-COMPONENTES.md`.
2. **Choose slug** — kebab-case, one UX surface per folder (`assistant-ui-shell`, not `assistant-everything`).
3. **Inventory source** — list files that are UI, hooks, and minimal host deps; mark brand-specific pieces to generalize.
4. **Create folder**:
   - Copy [`templates/_skeleton/README.md`](../../templates/_skeleton/README.md) structure as checklist.
   - `src/` with components + `types.ts` + `config.ts`.
   - `fixtures/*.json` only for demo (small).
   - `host/` only if the template must be self-contained.
   - `api/*.example.ts` optional stub routes.
5. **Write README** (mandatory sections — see pattern doc):
   - Propósito, stack, dependências do host, estrutura, integração, demo vs produção, UX checklist, adapter, anti-padrões.
6. **Expose adapter** — TypeScript interface between UI and backend; default demo transport.
7. **Register** — add row to `templates/README.md`; add guide cross-link if new domain patterns emerge.
8. **Strip coupling** — remove analytics, contact forms, product names; use props or JSON for copy.
9. **Validate mentally** — mobile modal + desktop float, reduced motion, safe-area, session persistence described in README.

## Creating a *new* template from scratch

1. Duplicate `templates/_skeleton/` → `templates/<new-slug>/`.
2. Fill README before adding more than stub files.
3. Implement smallest vertical slice (one interactive path).
4. Add `fixtures/` only if demo improves onboarding.

## Extracting from an existing project

| Keep in template | Leave in product |
| ---------------- | ---------------- |
| `assistant-bar`, `assistant-chat` shell, provider, store (simplified) | `content/assistant/`, `pipeline.ts`, embeddings |
| `overlay-sheet`, keyboard/scroll hooks (or document host imports) | Treim avatar, Umami, Cal, contact form |
| `AssistantTransport` + demo JSON | Receipts, Blob transcript, quota (document as optional extension) |

Replace project tokens (`ink`, `paper`) with neutral Tailwind in the template README instruct to remap.

## Output checklist

- [ ] `templates/<slug>/README.md` complete
- [ ] `templates/README.md` index updated
- [ ] No `.env`, keys, or private URLs in template
- [ ] `src/index.ts` or documented entry path
- [ ] Fixture JSON &lt; ~5 KB unless user asks otherwise

## Related

- Agent: `.agents/agents/component-template-author/agent.md`
- Reference template: `templates/assistant-ui-shell/`
