---
title: "YAGNI and Complexity Control"
domain: general
category: "maintainability"
status: draft
last_reviewed: 2026-10-14
tags: [yagni, simplicity, maintainability, overengineering, abstraction]
applies_to: ["application code", "architecture decisions", "feature design"]
related:
  - "general/references/solid-principles-as-design-constraints.md"
intended_use: [human-reference, agent-reference, implementation-reference, code-review-reference]
intended_agents: [architecture, backend, frontend, code-review]
---

# YAGNI and Complexity Control

## Purpose

YAGNI (You Aren't Gonna Need It) prevents speculative features and abstractions from increasing the cost of understanding, testing, and changing code before a real requirement exists.

## Decision Summary

- Implement the current requirement with the smallest design that preserves correctness and a credible extension seam.
- Separate likely future change from imagined future change.
- Prefer reversible decisions when uncertainty is high.
- Add generality when a second concrete use case proves the abstraction is useful.
- Do not confuse simplicity with skipping necessary validation, boundaries, or observability.

## Review Questions

- What user or system requirement needs this abstraction today?
- Is the future scenario evidenced by an actual roadmap or current constraint?
- Does the design reduce change cost, or only add indirection?
- Can the decision be reversed without a data migration or public contract break?
- What is the cost of waiting until the second use case appears?

## Validation

Compare the proposed design with a direct implementation by counting concepts, branches, dependencies, tests, operational controls, and migration cost. Review whether the simpler version still meets performance, security, reliability, and extensibility requirements.

## Anti-Patterns

- Building plugin systems, generic frameworks, or configuration layers for one use case.
- Adding microservices or multiple datastores without a measured need.
- Designing for every possible provider before one provider is integrated.
- Using “YAGNI” to justify omitting current requirements or known failure handling.

## Source Inspiration

This guide was inspired by:

- [O maior erro que Programadores cometem e como o YAGNI pode salvar seu código](https://www.youtube.com/watch?v=wjtfJ9c4KdM): avoiding speculative complexity while preserving room for evidence-driven evolution.

## References

- [SOLID Principles as Design Constraints](solid-principles-as-design-constraints.md)
