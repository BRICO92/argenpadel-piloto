-- ARGENPADEL · RBAC administrativo
-- Estar autenticado no alcanza: solo usuarios con app_metadata.role = 'admin'
-- pueden acceder o modificar datos y escrituras operativas de administración.

drop policy if exists club_financial_config_read on public.club_financial_config;
drop policy if exists club_financial_config_write on public.club_financial_config;
create policy club_financial_config_read
  on public.club_financial_config for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy club_financial_config_write
  on public.club_financial_config for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists financial_transactions_read on public.financial_transactions;
drop policy if exists financial_transactions_write on public.financial_transactions;
create policy financial_transactions_read
  on public.financial_transactions for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy financial_transactions_write
  on public.financial_transactions for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists cash_closings_read on public.cash_closings;
drop policy if exists cash_closings_write on public.cash_closings;
create policy cash_closings_read
  on public.cash_closings for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy cash_closings_write
  on public.cash_closings for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists app_shared_state_admin_insert on public.app_shared_state;
drop policy if exists app_shared_state_admin_update on public.app_shared_state;

create policy app_shared_state_admin_insert
  on public.app_shared_state
  for insert
  to authenticated
  with check (
    state_key in ('court_slots', 'recurring_bookings')
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy app_shared_state_admin_update
  on public.app_shared_state
  for update
  to authenticated
  using (
    state_key in ('court_slots', 'recurring_bookings')
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    state_key in ('court_slots', 'recurring_bookings')
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
