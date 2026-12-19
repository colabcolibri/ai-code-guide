---
title: "Software Failure Prevention and Safe Operation"
domain: security
category: "reliability"
status: draft
last_reviewed: 2026-10-14
tags: [software-safety, reliability, validation, observability, incident-prevention, fail-safe]
applies_to: ["safety-critical software", "high-impact automation", "production systems"]
related: []
intended_use: [human-reference, agent-reference, code-review-reference, troubleshooting-reference]
intended_agents: [architecture, backend, security, testing, devops]
---

# Software Failure Prevention and Safe Operation

## Purpose

Prevent software defects from becoming catastrophic failures by combining domain-aware validation, independent safeguards, controlled rollout, observability, and safe failure behavior.

## Decision Summary

- Treat numeric ranges, units, overflow, timing, and state transitions as explicit contracts.
- Separate monitoring from the component being monitored when a failure could disable both.
- Prefer fail-safe behavior for dangerous or irreversible operations.
- Validate assumptions at boundaries and test exceptional paths, not only the happy path.
- Use staged deployment, rollback, rehearsed recovery, and independent review for high-impact changes.

## Safety Controls

| Risk | Control |
| --- | --- |
| Invalid or overflowing values | Range checks, units, invariants, property tests |
| Stale or ambiguous state | Explicit state machine and timeout behavior |
| One defect disables a safeguard | Independent monitors and failover paths |
| Unobserved production failure | Structured logs, metrics, alerts, and audit trails |
| Unrecoverable rollout | Canary release, rollback, feature flags, migration rehearsal |

## Validation

Test overflow, invalid input, timing races, stale data, partial failure, restart recovery, degraded dependencies, and operator mistakes. Run fault injection where the consequences justify it. Review whether alerts are actionable and whether operators can safely stop or roll back the system.

## Anti-Patterns

- Assuming a tested happy path proves safety.
- Reusing one component as both the primary function and its only safety monitor.
- Silently accepting invalid units, ranges, or fallback values.
- Shipping irreversible changes without rollback or recovery rehearsal.
- Treating historical incidents as anecdotes instead of design requirements.

## Source Inspiration

This guide was inspired by:

- [O ERRO DE SOFTWARE MAIS LETAL DA HISTÓRIA | THERAC 25](https://www.youtube.com/watch?v=4WCYIdJxTQw): unsafe failure modes, operator feedback, and the danger of insufficient independent safeguards.
- [A HISTÓRIA NÃO CONTADA DO DESASTRE DO ARIANE 5](https://www.youtube.com/watch?v=fybymNqbzLg): unvalidated assumptions, numeric conversion, reuse of context-specific software, and inadequate pre-launch testing.

## References

- Fault-tolerant design, defensive programming, and incident-learning practices.
