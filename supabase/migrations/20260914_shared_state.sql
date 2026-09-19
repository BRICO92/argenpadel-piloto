-- ARGENPADEL: estado compartido del piloto entre celular, PC y otros dispositivos
create table if not exists public.app_shared_state (
  state_key text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.app_shared_state enable row level security;
drop policy if exists app_shared_state_read on public.app_shared_state;
create policy app_shared_state_read on public.app_shared_state for select using (true);
drop policy if exists app_shared_state_insert on public.app_shared_state;
create policy app_shared_state_insert on public.app_shared_state for insert with check (true);
drop policy if exists app_shared_state_update on public.app_shared_state;
create policy app_shared_state_update on public.app_shared_state for update using (true) with check (true);
