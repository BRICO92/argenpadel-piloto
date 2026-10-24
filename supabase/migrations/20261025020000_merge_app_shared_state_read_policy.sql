-- Consolidate the public-state and admin-only recurring-booking reads into a
-- single SELECT policy. The predicates are mutually exclusive, but Supabase's
-- advisor flags separate permissive SELECT policies for the same role.

DROP POLICY IF EXISTS app_shared_state_read_recurring_admin ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_read ON public.app_shared_state;

CREATE POLICY app_shared_state_read
  ON public.app_shared_state
  FOR SELECT TO anon, authenticated
  USING (
    state_key <> 'recurring_bookings'
    OR (
      state_key = 'recurring_bookings'
      AND auth.role() = 'authenticated'
      AND (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    )
  );
