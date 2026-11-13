-- Evaluate auth.role() once per statement rather than once per shared-state row.
-- This preserves the read authorization from the previous migration while
-- avoiding the Supabase auth_rls_initplan performance warning.

DROP POLICY IF EXISTS app_shared_state_read ON public.app_shared_state;

CREATE POLICY app_shared_state_read
  ON public.app_shared_state
  FOR SELECT TO anon, authenticated
  USING (
    state_key <> 'recurring_bookings'
    OR (
      state_key = 'recurring_bookings'
      AND (SELECT auth.role()) = 'authenticated'
      AND (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    )
  );
