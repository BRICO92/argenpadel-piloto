-- ARGENPADEL · proteger escrituras operativas de administración
-- app_shared_state sigue siendo público para el estado del piloto,
-- pero las agendas de administración no deben poder modificarse sin sesión.

alter table public.app_shared_state enable row level security;

drop policy if exists app_shared_state_insert on public.app_shared_state;
drop policy if exists app_shared_state_update on public.app_shared_state;

create policy app_shared_state_insert
  on public.app_shared_state
  for insert
  to anon, authenticated
  with check (
    state_key not in ('court_slots', 'recurring_bookings')
  );

create policy app_shared_state_admin_insert
  on public.app_shared_state
  for insert
  to authenticated
  with check (
    state_key in ('court_slots', 'recurring_bookings')
  );

create policy app_shared_state_update
  on public.app_shared_state
  for update
  to anon, authenticated
  using (
    state_key not in ('court_slots', 'recurring_bookings')
  )
  with check (
    state_key not in ('court_slots', 'recurring_bookings')
  );

create policy app_shared_state_admin_update
  on public.app_shared_state
  for update
  to authenticated
  using (
    state_key in ('court_slots', 'recurring_bookings')
  )
  with check (
    state_key in ('court_slots', 'recurring_bookings')
  );
