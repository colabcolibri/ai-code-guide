---
title: "Choosing a Database by Access Pattern"
domain: database
category: "schema-design"
status: draft
last_reviewed: 2026-10-14
tags: [database, system-design, access-patterns, sql, nosql, scalability]
applies_to: ["new systems", "polyglot persistence", "system design interviews"]
related: []
intended_use: [human-reference, agent-reference, implementation-reference]
intended_agents: [database, architecture, backend]
---

# Choosing a Database by Access Pattern

## Purpose

Choose storage from the system's invariants, access patterns, consistency needs, and operational constraints—not from popularity or a technology checklist.

## Decision Summary

- Start with a relational database when transactions, relationships, constraints, and flexible querying dominate.
- Choose a document store when aggregate-shaped documents and independent retrieval are the primary access pattern.
- Choose a search engine for relevance-ranked text search, not as the source of truth.
- Choose key-value or in-memory storage for bounded, predictable lookups and latency-sensitive caching.
- Add a second datastore only when a measured workload or modeling conflict justifies the operational cost.

## Decision Path

1. Identify authoritative data and invariants.
2. List read and write patterns, including cardinality and latency targets.
3. Estimate volume, growth, throughput, and hot keys.
4. Decide consistency and transaction boundaries.
5. Prototype representative queries and failure modes.
6. Reassess after observing production-shaped workloads.

## Trade-offs

| Need | Common fit | Main cost |
| --- | --- | --- |
| Constraints and multi-record transactions | PostgreSQL/MySQL | Vertical limits and schema migrations |
| Aggregate retrieval | Document database | Cross-document queries and consistency |
| Relevance and autocomplete | Elasticsearch/OpenSearch | Separate indexing and eventual consistency |
| Very fast bounded lookup | Redis/key-value store | Memory cost and limited query flexibility |
| Large analytical scans | Columnar warehouse | Freshness and ingestion complexity |

## Validation

Benchmark realistic queries, writes, concurrency, failure recovery, index maintenance, backup restore, and schema evolution. Validate p95/p99 latency and not just average throughput.

## Anti-Patterns

- Picking a database before defining access patterns.
- Using a search index as the authoritative transactional store.
- Adding polyglot persistence without ownership and synchronization rules.
- Benchmarking toy data or single-user workloads.

## Source Inspiration

This guide was inspired by:

- [Como Escolher o Banco de Dados Correto pra sua Aplicação](https://www.youtube.com/watch?v=bhw4-Kq_RPs): choosing storage from workload, access patterns, consistency, and system-design constraints.

## References

- Official database documentation for the selected engine and its operational limits.
