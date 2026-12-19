---
title: "Design Pattern Selection Guide"
domain: general
category: "design-patterns"
status: draft
last_reviewed: 2026-10-14
tags: [design-patterns, adapter, decorator, observer, state, facade, strategy, factory, proxy]
applies_to: ["object-oriented design", "application architecture", "refactoring"]
related:
  - "general/references/solid-principles-as-design-constraints.md"
intended_use: [human-reference, agent-reference, implementation-reference, code-review-reference]
intended_agents: [architecture, backend, frontend, code-review]
---

# Design Pattern Selection Guide

## Purpose

Choose a design pattern because a recurring design pressure exists, not because a pattern name is available. The pattern should make ownership, variation, or collaboration clearer than the simpler code it replaces.

## Pattern-to-Pressure Map

| Pressure | Candidate pattern | Main benefit | Main risk |
| --- | --- | --- | --- |
| Incompatible interfaces | Adapter | Isolate integration mismatch | Hiding a poor boundary |
| Add behavior without subclass explosion | Decorator | Compose cross-cutting behavior | Deep wrapper chains |
| Notify many consumers of a state change | Observer | Decouple publisher from subscribers | Hidden ordering and lifecycle |
| Behavior changes with lifecycle state | State | Make transitions explicit | State classes without real variation |
| Simplify a complex subsystem | Facade | Narrow the client-facing API | God facade |
| Select an algorithm at runtime | Strategy | Replace branching with explicit policy | One class per trivial branch |
| Share a common algorithm skeleton | Template Method | Centralize invariant steps | Fragile inheritance |
| Delay or control access | Proxy | Add caching, authorization, or remote access policy | Surprising behavior and latency |
| Centralize construction variation | Factory | Keep creation policy separate | Factory indirection with no variation |

## Selection Rules

1. State the design pressure in one sentence.
2. Implement the simplest direct version first when the variation is not yet real.
3. Introduce the smallest pattern that isolates the pressure.
4. Test the contract and lifecycle, not the pattern's class names.
5. Remove the pattern if it increases indirection without reducing change cost.

## Validation

Compare the before-and-after dependency graph, number of affected files for a new variation, test setup cost, runtime behavior, and readability for a developer unfamiliar with the pattern.

## Anti-Patterns

- Using Singleton for global convenience; it hides dependencies and complicates tests.
- Applying Factory, Facade, or Proxy around one trivial operation.
- Using inheritance where composition is safer.
- Treating pattern structure as more important than the domain contract.

## Source Inspiration

This guide consolidates the channel's videos on Simple Factory, Adapter, Facade, Decorator, Observer, State, Template Method, Proxy, Strategy, and Singleton.

## References

- Gang of Four design patterns and refactoring practices.
