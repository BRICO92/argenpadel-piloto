\set ON_ERROR_STOP on
-- Read-only inventory of every public index and FK-supporting access path.
-- Run with: psql "$SUPABASE_DB_URL" -X -f scripts/audit-indexes.sql
-- This script never creates, alters, or drops database objects.
BEGIN TRANSACTION READ ONLY;

SELECT
  ns.nspname AS schema_name,
  tbl.relname AS table_name,
  idx.relname AS index_name,
  am.amname AS access_method,
  pg_get_indexdef(i.indexrelid) AS index_definition,
  pg_get_expr(i.indpred, i.indrelid) AS partial_predicate,
  pg_get_expr(i.indexprs, i.indrelid) AS index_expressions,
  COALESCE(cons.constraint_types, '') AS backed_constraint_types,
  COALESCE(fk.supported_foreign_keys, '') AS supported_foreign_keys,
  (fk.supported_foreign_keys IS NOT NULL) AS supports_foreign_key,
  i.indisprimary AS is_primary,
  i.indisunique AS is_unique,
  i.indisvalid AS is_valid,
  i.indisready AS is_ready,
  i.indislive AS is_live,
  pg_relation_size(idx.oid) AS size_bytes,
  pg_size_pretty(pg_relation_size(idx.oid)) AS size_pretty,
  COALESCE(st.idx_scan, 0) AS scans_since_stats_reset,
  COALESCE(st.idx_tup_read, 0) AS index_tuples_read,
  COALESCE(st.idx_tup_fetch, 0) AS heap_tuples_fetched,
  tbl.reltuples::bigint AS estimated_table_rows,
  stats.last_analyze,
  stats.last_autoanalyze,
  db.stats_reset
FROM pg_index i
JOIN pg_class idx ON idx.oid = i.indexrelid
JOIN pg_class tbl ON tbl.oid = i.indrelid
JOIN pg_namespace ns ON ns.oid = tbl.relnamespace
JOIN pg_am am ON am.oid = idx.relam
LEFT JOIN pg_stat_user_indexes st ON st.indexrelid = i.indexrelid
LEFT JOIN pg_stat_user_tables stats ON stats.relid = tbl.oid
LEFT JOIN pg_stat_database db ON db.datname = current_database()
LEFT JOIN LATERAL (
  SELECT string_agg(
    DISTINCT c.contype::text, ',' ORDER BY c.contype::text
  ) AS constraint_types
  FROM pg_constraint c
  WHERE c.conindid = i.indexrelid
) cons ON true
LEFT JOIN LATERAL (
  SELECT string_agg(
    format('%I (%s)', c.conname, pg_get_constraintdef(c.oid)),
    '; ' ORDER BY c.conname
  ) AS supported_foreign_keys
  FROM pg_constraint c
  WHERE c.contype = 'f'
    AND c.conrelid = i.indrelid
    AND am.amname = 'btree'
    AND i.indisvalid AND i.indisready AND i.indislive
    AND i.indpred IS NULL
    AND i.indexprs IS NULL
    AND i.indnkeyatts >= cardinality(c.conkey)
    AND (i.indkey::smallint[])[0:cardinality(c.conkey)-1] = c.conkey
) fk ON true
WHERE ns.nspname = 'public'
ORDER BY ns.nspname, tbl.relname, idx.relname;

SELECT
  count(*) AS total_public_indexes,
  count(*) FILTER (WHERE i.indisvalid AND i.indisready AND i.indislive) AS valid_ready_live,
  count(*) FILTER (WHERE NOT (i.indisvalid AND i.indisready AND i.indislive)) AS invalid_not_ready_or_not_live,
  count(*) FILTER (WHERE i.indisprimary) AS primary_indexes,
  count(*) FILTER (WHERE i.indisunique AND NOT i.indisprimary) AS non_primary_unique_indexes,
  count(*) FILTER (
    WHERE EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conindid = i.indexrelid)
  ) AS constraint_backed_indexes,
  count(*) FILTER (
    WHERE NOT EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conindid = i.indexrelid)
  ) AS non_constraint_indexes,
  count(*) FILTER (WHERE COALESCE(s.idx_scan, 0) = 0) AS zero_scan_since_stats_reset,
  pg_size_pretty(COALESCE(sum(pg_relation_size(i.indexrelid)), 0)::bigint) AS total_index_size
FROM pg_index i
JOIN pg_class t ON t.oid = i.indrelid
JOIN pg_namespace n ON n.oid = t.relnamespace
LEFT JOIN pg_stat_user_indexes s ON s.indexrelid = i.indexrelid
WHERE n.nspname = 'public';

WITH foreign_keys AS (
  SELECT c.oid, c.conname, c.conrelid, c.conkey
  FROM pg_constraint c
  JOIN pg_namespace n ON n.oid = c.connamespace
  WHERE c.contype = 'f' AND n.nspname = 'public'
)
SELECT
  count(*) AS public_foreign_keys,
  count(*) FILTER (WHERE EXISTS (
    SELECT 1
    FROM pg_index i
    JOIN pg_class idx ON idx.oid = i.indexrelid
    JOIN pg_am am ON am.oid = idx.relam
    WHERE i.indrelid = f.conrelid
      AND am.amname = 'btree'
      AND i.indisvalid AND i.indisready AND i.indislive
      AND i.indpred IS NULL
      AND i.indexprs IS NULL
      AND i.indnkeyatts >= cardinality(f.conkey)
      AND (i.indkey::smallint[])[0:cardinality(f.conkey)-1] = f.conkey
  )) AS foreign_keys_with_supporting_index,
  count(*) FILTER (WHERE NOT EXISTS (
    SELECT 1
    FROM pg_index i
    JOIN pg_class idx ON idx.oid = i.indexrelid
    JOIN pg_am am ON am.oid = idx.relam
    WHERE i.indrelid = f.conrelid
      AND am.amname = 'btree'
      AND i.indisvalid AND i.indisready AND i.indislive
      AND i.indpred IS NULL
      AND i.indexprs IS NULL
      AND i.indnkeyatts >= cardinality(f.conkey)
      AND (i.indkey::smallint[])[0:cardinality(f.conkey)-1] = f.conkey
  )) AS foreign_keys_without_supporting_index
FROM foreign_keys f;

ROLLBACK;
