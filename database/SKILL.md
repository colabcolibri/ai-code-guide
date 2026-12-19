---
name: database-engineering
description: Design schemas, choose storage engines, optimize PostgreSQL text search, write safe Supabase Row Level Security (RLS) policies, and plan database sharding. Use when selecting a database by access pattern, building full-text or trigram search in Postgres, authoring or auditing RLS policies, or evaluating horizontal database partitioning.
---

# Database Engineering

Decision router and patterns for storage selection, PostgreSQL search, Row Level Security (RLS), and horizontal scaling.

## Core Principles

1. **Choose storage from access patterns and invariants:** default to PostgreSQL unless a concrete workload constraint proves otherwise.
2. **Make RLS the authoritative boundary:** every table exposed to client or user-scoped JWTs must enforce both `USING` (reads/visibility) and `WITH CHECK` (writes), with indexable predicates (`(select auth.uid())` initplan pattern).
3. **Index for real queries:** combine PostgreSQL Full Text Search (`tsvector` + GIN) with `pg_trgm` when users expect typo-tolerant or partial matching.
4. **Delay sharding as long as possible:** exhaust indexing, query tuning, connection pooling, and read replicas before introducing shard keys and cross-shard queries.

---

## Selective Reading (Open Only What You Need)

| Problem / Database Task | Read |
| ----------------------- | ---- |
| Choosing SQL vs document vs key-value vs time-series by workload | [references/choosing-a-database-by-access-pattern.md](references/choosing-a-database-by-access-pattern.md) |
| PostgreSQL Full Text Search, `pg_trgm`, GIN indexes, ranking, safe queries | [references/postgresql-text-search-best-practices.md](references/postgresql-text-search-best-practices.md) |
| Supabase RLS policies, `USING` vs `WITH CHECK`, multi-tenant auth, views, storage, perf | [references/supabase-row-level-security-best-practices.md](references/supabase-row-level-security-best-practices.md) |
| Horizontal sharding, shard keys, routing, rebalancing, trade-offs | [references/database-sharding-best-practices.md](references/database-sharding-best-practices.md) |

---

## Decision Matrix

| Question | Default Recommendation |
| -------- | ---------------------- |
| Default primary database for transactional apps | PostgreSQL |
| Exact/stemming search vs substring/autocomplete search | `tsvector` (GIN) for word/stem search; `pg_trgm` (GIN) for `ILIKE`/prefix/typo search |
| Multi-tenant or role-based access in Supabase | RLS enabled on every table + `(select auth.uid())` initplan + `SECURITY INVOKER` views |
| Counting large tables over PostgREST | `select('id', { count: 'exact', head: true })` (never fetch rows to count in memory) |
| Single Postgres instance hitting write ceiling | Vertical scale + query/index tuning + partitioning before horizontal sharding |

---

## Workflows

### When authoring or auditing RLS policies
1. Confirm `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` is set on every exposed table.
2. Check every operation separately (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) — remember `UPDATE` needs both `USING` (old row) and `WITH CHECK` (new row).
3. Wrap `auth.uid()` / `auth.jwt()` calls in `(select auth.uid())` so Postgres evaluates them once per statement (initplan) instead of once per row.
4. Verify views use `security_invoker = true` and `SECURITY DEFINER` helpers pin `SET search_path = ''` (or explicit safe schemas).
5. Read [references/supabase-row-level-security-best-practices.md](references/supabase-row-level-security-best-practices.md) for storage policies and helper patterns.

### When building search in PostgreSQL
1. Classify user expectation: full words/ranking (`tsvector` + `websearch_to_tsquery`) vs partial substring/typos (`pg_trgm` + `ILIKE`/`similarity`).
2. Create a stored generated `tsvector` column + GIN index (or trigram GIN index) matching the exact query expression.
3. Verify with `EXPLAIN (ANALYZE, BUFFERS)` that the index is actually used under realistic row counts (`references/postgresql-text-search-best-practices.md`).

---

## Red Flags (Anti-Patterns to Catch Immediately)

- **RLS disabled or `USING (true)` on multi-tenant tables:** leaks every tenant's rows via PostgREST.
- **Unwrapped `auth.uid()` inside RLS policies on large tables:** forces per-row evaluation and kills index scans.
- **Unbounded `ILIKE '%term%'` without `pg_trgm` GIN index:** triggers sequential scans on every keystroke.
- **Counting rows by downloading rows through PostgREST:** silently truncates at `max_rows` (e.g., 1,000).
- **Choosing a bad shard key (e.g., monotonic timestamp or low-cardinality status):** creates hot shards and expensive cross-shard fan-out.

---

## Database Review Checklist

- [ ] Every user-facing table has RLS enabled with explicit `SELECT`, `INSERT`, `UPDATE`, `DELETE` policies.
- [ ] RLS predicates wrap `auth.uid()` / `auth.jwt()` in `(select ...)` and have supporting indexes on filter columns.
- [ ] Views do not accidentally bypass RLS (`security_invoker = true` where appropriate).
- [ ] Text search queries use indexed expressions verified via `EXPLAIN ANALYZE`.
- [ ] Foreign keys and hot filter columns have indexes; counts use DB-side `COUNT(*)`.
