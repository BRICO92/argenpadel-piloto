-- Remove seven valid but unused indexes that do not support foreign keys,
-- are not covered by current application queries, and belong to empty tables
-- in the current production database. Keep the transaction_date index because
-- the administration dashboard filters/orders financial transactions by date.
-- No CASCADE: PostgreSQL must reject this migration if an unreviewed dependency exists.

DROP INDEX IF EXISTS public.idx_banners_active;
DROP INDEX IF EXISTS public.cash_closings_date_idx;
DROP INDEX IF EXISTS public.financial_transactions_payment_method_idx;
DROP INDEX IF EXISTS public.financial_transactions_source_type_idx;
DROP INDEX IF EXISTS public.idx_matches_status_time;
DROP INDEX IF EXISTS public.idx_points_expiry;
DROP INDEX IF EXISTS public.idx_tournaments_dates;
