-- ARGENPADEL · reparación de drift de estado compartido
-- La migración histórica quedó registrada en Supabase pero la tabla no existe.
-- Esta migración es idempotente y reconstruye exactamente el contrato usado por la app.

create table if not exists public.app_shared_state (
  state_key text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.app_shared_state enable row level security;

drop policy if exists app_shared_state_read on public.app_shared_state;
create policy app_shared_state_read
  on public.app_shared_state for select
  using (true);

drop policy if exists app_shared_state_insert on public.app_shared_state;
create policy app_shared_state_insert
  on public.app_shared_state for insert
  to anon, authenticated
  with check (state_key not in ('court_slots', 'recurring_bookings'));

drop policy if exists app_shared_state_admin_insert on public.app_shared_state;
create policy app_shared_state_admin_insert
  on public.app_shared_state for insert
  to authenticated
  with check (
    state_key in ('court_slots', 'recurring_bookings')
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists app_shared_state_update on public.app_shared_state;
create policy app_shared_state_update
  on public.app_shared_state for update
  to anon, authenticated
  using (state_key not in ('court_slots', 'recurring_bookings'))
  with check (state_key not in ('court_slots', 'recurring_bookings'));

drop policy if exists app_shared_state_admin_update on public.app_shared_state;
create policy app_shared_state_admin_update
  on public.app_shared_state for update
  to authenticated
  using (
    state_key in ('court_slots', 'recurring_bookings')
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    state_key in ('court_slots', 'recurring_bookings')
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
