---
name: software-safety
description: Prevent catastrophic software failures through independent safeguards, strict input validation, fail-safe defaults, and staged rollouts. Use when designing high-impact mutations, kill switches, irreversible workflows, financial or operational state changes, or conducting pre-launch failure-mode reviews.
---

# Software Safety & Safe Operation

Decision router and engineering principles for preventing high-impact incidents through defense-in-depth, fail-closed defaults, and safe rollouts.

## Core Principles

1. **Independent safeguards:** never rely on a single check (e.g., UI-only validation) to prevent irreversible damage; layer independent controls (schema validation + authorization + DB constraints + confirmation/dry-run).
2. **Fail safe (fail closed):** when configuration, permissions, or upstream checks are unavailable, deny or halt rather than proceeding blindly.
3. **Reversibility and staged rollouts:** prefer soft states, feature flags, kill switches, and gradual rollouts over big-bang irreversible changes.
4. **Eliminate silent failures:** silent truncation, implicit coercion, or swallowed errors are worse than loud failures.

---

## Selective Reading (Open Only What You Need)

| Problem / Safety Task | Read |
| --------------------- | ---- |
| Validation, independent safeguards, fail-safe behavior, staged rollout, lessons from catastrophic failures | [references/software-failure-prevention-and-safe-operation.md](references/software-failure-prevention-and-safe-operation.md) |
| Applying `dry_run`, `confirm=true`, and fail-closed policy to AI tool calls | [../ai/mcp-server/references/policy-and-tool-design.md](../ai/mcp-server/references/policy-and-tool-design.md) |

---

## Decision Matrix

| Operation Risk | Required Safeguards |
| -------------- | ------------------- |
| Routine read | Auth + RLS + rate limit |
| Standard write | Schema validation + Auth/RLS + audit log + `dry_run` (for automated/AI callers) |
| High-impact / destructive action (publish, bulk update, delete, billing) | Explicit confirmation (`confirm=true` / typed confirmation) + preview/dry-run + independent server/DB guard + rollback plan |
| External automation / AI integration | Global kill switch + per-action toggle + fail-closed policy |

---

## Workflows

### Pre-launch failure-mode review for a high-risk feature
1. **Enumerate worst-case failures:** ask *"What is the worst thing a bug, double-click, retry storm, or prompt-injected AI could trigger here?"*
2. **Verify independent barriers:** confirm at least two independent layers block the failure (e.g., app policy AND database constraint/RLS) (`references/software-failure-prevention-and-safe-operation.md`).
3. **Check failure defaults:** simulate DB/config timeout — does the system fail closed or fail open?
4. **Plan staged rollout & rollback:** verify kill switch, feature flag, or reversible migration path before shipping to 100% of users.

---

## Red Flags (Anti-Patterns to Catch Immediately)

- **Single point of safety in the UI:** disabling a button in React without enforcing the same rule on the server and DB.
- **Fail-open security/config checks:** catching an exception and returning `allowed = true`.
- **Silent partial success or truncation:** returning a partial count or dropping invalid fields without alerting the caller.
- **Irreversible batch/delete scripts** with no `dry_run` mode and no backup/rollback plan.

---

## Safety Review Checklist

- [ ] High-impact or irreversible operations require explicit confirmation and support dry-run/preview.
- [ ] Missing or corrupted config fails closed (never silently grants access or skips validation).
- [ ] Operational kill switches exist for high-risk integrations and background writers.
- [ ] Changes roll out incrementally with clear rollback steps.
