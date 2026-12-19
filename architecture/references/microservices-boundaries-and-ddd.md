---
title: "Microservice Boundaries and Domain-Driven Design"
domain: architecture
category: "boundaries"
status: draft
last_reviewed: 2026-10-14
tags: [microservices, domain-driven-design, bounded-context, modularity, distributed-systems]
applies_to: ["service decomposition", "modular monoliths", "domain-driven design"]
related: []
intended_use: [human-reference, agent-reference, implementation-reference, code-review-reference]
intended_agents: [architecture, backend, code-review]
---

# Microservice Boundaries and Domain-Driven Design

## Purpose

Use domain boundaries to decide where code and ownership should be separated. Microservices are a deployment and ownership strategy, not a substitute for understanding the domain.

## Decision Summary

- Identify bounded contexts, business capabilities, ownership, and consistency boundaries before extracting services.
- Prefer a modular monolith when independent deployment and scaling are not yet needed.
- Keep each service responsible for its data and domain decisions.
- Communicate through explicit contracts rather than shared tables.
- Split only when the boundary reduces coupling or enables a real operational benefit.

## Boundary Test

A candidate boundary is stronger when it has distinct language, rules, data ownership, change cadence, team ownership, and failure tolerance. It is weaker when two “services” share transactions, tables, models, and release coordination.

## Validation

Map dependencies, transaction flows, deployment frequency, incidents, and cross-service call graphs. A decomposition is not successful if it increases synchronous calls, distributed transactions, or coordination without reducing meaningful coupling.

## Anti-Patterns

- One microservice per database table.
- Shared database schemas used as an integration API.
- Splitting a stable monolith before measuring its bottleneck.
- Calling internal CRUD endpoints across services to reconstruct one aggregate.
- Ignoring ownership and on-call responsibility.

## Source Inspiration

This guide was inspired by:

- [Microsserviços: A Maior Armadilha da Arquitetura Moderna | E o Que Domain Driven Design Tem a Ver?](https://www.youtube.com/watch?v=JXeJUfBCg4U): service boundaries, DDD, and the cost of premature decomposition.

## References

- Domain-driven design bounded contexts and modular architecture.
