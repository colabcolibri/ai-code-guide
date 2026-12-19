---
title: "Object Calisthenics for Cohesive Code"
domain: general
category: "refactoring"
status: draft
last_reviewed: 2026-10-14
tags: [object-calisthenics, cohesion, encapsulation, primitive-obsession, law-of-demeter, refactoring]
applies_to: ["object-oriented code", "domain models", "legacy refactoring"]
related:
  - "general/references/solid-principles-as-design-constraints.md"
intended_use: [human-reference, agent-reference, implementation-reference, code-review-reference]
intended_agents: [architecture, backend, code-review]
---

# Object Calisthenics for Cohesive Code

## Purpose

Object Calisthenics is a set of deliberately strict constraints that exposes hidden coupling and weak models. Use it as a refactoring exercise and design lens, not as an absolute law for every codebase.

## Recommended Constraints

- Keep methods small enough to reveal one responsibility.
- Avoid deep nesting by modeling decisions and transitions explicitly.
- Wrap primitive concepts that carry domain meaning, such as `EmailAddress`, `Money`, or `OrderStatus`.
- Prefer first-class collections when a collection has invariants or behavior.
- Keep fields encapsulated and make state transitions explicit.
- Reduce navigation through object graphs; ask an object for a result instead of reaching through several collaborators.
- Prefer polymorphism or a strategy when behavior varies by type and the variation is stable.

## Trade-offs

Strict application can increase types and ceremony, obscure simple data transformations, or fight a framework's conventions. Apply the constraints where they improve cohesion, testability, and domain clarity.

## Validation

Look for reduced conditional complexity, fewer hidden invariants, narrower dependencies, better unit-test seams, and names that express domain concepts. Reject changes that only increase class count without improving behavior ownership.

## Anti-Patterns

- Replacing every primitive with a wrapper that has no behavior.
- Eliminating all `else` branches while making control flow harder to understand.
- Applying Law of Demeter mechanically to stable data-transfer transformations.
- Hiding simple code behind excessive polymorphism.

## Source Inspiration

This guide was inspired by the channel's Object Calisthenics series covering primitive obsession, getters and setters, `else`, cohesion, and the Law of Demeter.

## References

- Object Calisthenics and encapsulation-focused refactoring techniques.
