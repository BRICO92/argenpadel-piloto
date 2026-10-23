-- Remove the redundant SELECT policy: cash_closings_write already applies to ALL commands
-- for authenticated administrators with the identical admin-role predicate.
-- PostgreSQL permissive policies combine with OR, so removing the duplicate does not
-- change the effective SELECT authorization.
BEGIN;

DROP POLICY IF EXISTS cash_closings_read ON public.cash_closings;

COMMIT;
