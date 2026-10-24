-- Merge overlapping app_shared_state write policies without broadening access.
-- Preserve the admin-only keys and the existing non-admin key behavior.

DROP POLICY IF EXISTS app_shared_state_admin_insert ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_insert ON public.app_shared_state;
CREATE POLICY app_shared_state_insert ON public.app_shared_state
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    (
      state_key = ANY (ARRAY['court_slots'::text, 'recurring_bookings'::text])
      AND (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    )
    OR state_key <> ALL (ARRAY['court_slots'::text, 'recurring_bookings'::text])
  );

DROP POLICY IF EXISTS app_shared_state_admin_update ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_update ON public.app_shared_state;
CREATE POLICY app_shared_state_update ON public.app_shared_state
  FOR UPDATE TO anon, authenticated
  USING (
    (
      state_key = ANY (ARRAY['court_slots'::text, 'recurring_bookings'::text])
      AND (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    )
    OR state_key <> ALL (ARRAY['court_slots'::text, 'recurring_bookings'::text])
  )
  WITH CHECK (
    (
      state_key = ANY (ARRAY['court_slots'::text, 'recurring_bookings'::text])
      AND (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    )
    OR state_key <> ALL (ARRAY['court_slots'::text, 'recurring_bookings'::text])
  );