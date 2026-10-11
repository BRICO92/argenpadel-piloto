-- These reference tables have RLS enabled but intentionally have no policies.
-- No application code currently consumes them through PostgREST. Remove direct SQL
-- grants as defense in depth; service_role retains its existing privileges.
REVOKE ALL PRIVILEGES ON TABLE public.category_promotions, public.category_thresholds
  FROM anon, authenticated;
