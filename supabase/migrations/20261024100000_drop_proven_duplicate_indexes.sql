-- Remove redundant non-unique B-tree indexes covered by existing unique indexes.
-- Each candidate is valid/ready, has zero recorded scans, and its key columns are
-- an exact match or a left-prefix of an existing valid unique index.
-- Keep the unique indexes: they enforce data integrity and provide the lookup path.

DROP INDEX IF EXISTS public.idx_elo_user_modality;
DROP INDEX IF EXISTS public.idx_tournament_seeds_tournament;
DROP INDEX IF EXISTS public.idx_org_members_org;
DROP INDEX IF EXISTS public.idx_tc_tournament;
DROP INDEX IF EXISTS public.idx_opponent_history_tournament;
DROP INDEX IF EXISTS public.idx_pair_history_tournament;
DROP INDEX IF EXISTS public.idx_series_org;