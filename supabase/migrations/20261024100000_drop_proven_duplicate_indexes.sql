-- Remove redundant non-unique indexes fully covered by existing unique indexes.
-- Both pairs use the same B-tree key columns and have no predicate.
-- Keep the unique indexes: they enforce data integrity and provide the same lookup path.

DROP INDEX IF EXISTS public.idx_elo_user_modality;
DROP INDEX IF EXISTS public.idx_tournament_seeds_tournament;