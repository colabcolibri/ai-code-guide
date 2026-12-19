---
title: "SOLID Principles as Design Constraints"
domain: general
category: "maintainability"
status: draft
last_reviewed: 2026-10-14
tags: [solid, object-oriented-design, coupling, cohesion, maintainability, testing]
applies_to: ["object-oriented code", "application services", "domain logic"]
related: []
intended_use: [human-reference, agent-reference, implementation-reference, code-review-reference]
intended_agents: [architecture, backend, frontend, code-review]
---

# SOLID Principles as Design Constraints

## Purpose

Use SOLID as a set of questions about coupling, cohesion, substitutability, and change—not as a checklist that requires an interface or abstraction for every class.

## Decision Summary

- Split responsibilities when changes have different reasons or ownership.
- Extend behavior through stable contracts when modification would create repeated branching.
- Keep abstractions aligned with the clients that consume them.
- Require substitutable implementations to preserve the behavioral contract.
- Invert dependencies at architectural boundaries, while keeping simple local code simple.

## Practical Heuristics

| Principle | Ask | Warning sign |
| --- | --- | --- |
| Single Responsibility | What kind of change should affect this unit? | One class mixes policy, I/O, formatting, and orchestration |
| Open/Closed | Can a new case be added without editing stable policy? | Growing conditional chains across unrelated cases |
| Liskov Substitution | Can every implementation honor the promised behavior? | Subtypes throw for supported base operations or weaken guarantees |
| Interface Segregation | Does each client need every method? | Fat interfaces and empty implementations |
| Dependency Inversion | Does core policy depend on infrastructure details? | Domain logic constructs clients, SQL drivers, or frameworks directly |

## Validation

Review change scenarios, dependency direction, test seams, and the number of consumers affected by a new requirement. Prefer a small testable design over abstractions that only reduce line count.

## Anti-Patterns

- Creating interfaces solely to satisfy a rule.
- Treating every conditional as an Open/Closed violation.
- Inheriting for code reuse when composition expresses the relationship better.
- Hiding a concrete dependency behind an interface without improving ownership or testability.

## Source Inspiration

This guide was inspired by the channel's series on Single Responsibility, Open/Closed, Liskov, Interface Segregation, Dependency Inversion, and Adapter-based layered architecture.

## References

- SOLID principles and design-by-contract practices.
