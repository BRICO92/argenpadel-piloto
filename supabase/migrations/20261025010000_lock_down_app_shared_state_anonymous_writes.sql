-- Shared state is currently consumed by browser clients, but anonymous writes
-- would let any visitor overwrite tournament fixtures, results, or the active
-- tournament registry. Until writes move to tenant-scoped server-side APIs,
-- only authenticated users with the server-managed admin app_metadata claim may
-- mutate this table.
--
-- Court availability remains publicly readable by design. Recurring booking
-- definitions are private operational data and are readable only by admins.

DROP POLICY IF EXISTS app_shared_state_insert ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_admin_insert ON public.app_shared_state;
CREATE POLICY app_shared_state_insert_admin
  ON public.app_shared_state
  FOR INSERT TO authenticated
  WITH CHECK (
    (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );

DROP POLICY IF EXISTS app_shared_state_update ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_admin_update ON public.app_shared_state;
CREATE POLICY app_shared_state_update_admin
  ON public.app_shared_state
  FOR UPDATE TO authenticated
  USING (
    (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  )
  WITH CHECK (
    (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );

DROP POLICY IF EXISTS app_shared_state_read ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_read_recurring_admin ON public.app_shared_state;
CREATE POLICY app_shared_state_read
  ON public.app_shared_state
  FOR SELECT TO anon, authenticated
  USING (state_key <> 'recurring_bookings');

CREATE POLICY app_shared_state_read_recurring_admin
  ON public.app_shared_state
  FOR SELECT TO authenticated
  USING (
    state_key = 'recurring_bookings'
    AND (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );

REVOKE INSERT, UPDATE, DELETE ON public.app_shared_state FROM PUBLIC, anon;
REVOKE DELETE ON public.app_shared_state FROM authenticated;
GRANT INSERT, UPDATE ON public.app_shared_state TO authenticated;
