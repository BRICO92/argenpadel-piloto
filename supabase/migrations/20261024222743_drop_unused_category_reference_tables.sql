-- Remove abandoned category-reference tables after verifying they are empty,
-- have no application references, no inbound foreign keys, and no dependent
-- views, triggers, or functions. Category advice currently lives in
-- lib/padeliq.ts and does not read these tables.
--
-- Intentionally omit CASCADE so PostgreSQL stops the migration if an
-- unreviewed dependency exists.

DROP TABLE IF EXISTS public.category_promotions;
DROP TABLE IF EXISTS public.category_thresholds;
