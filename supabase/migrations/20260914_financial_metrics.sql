-- ARGENPADEL · métricas financieras del club/predio
create table if not exists public.club_financial_config (
  id uuid primary key default gen_random_uuid(),
  club_name text not null default 'Club',
  currency text not null default 'ARS',
  court_cost_60 numeric(12,2) not null default 0,
  court_cost_90 numeric(12,2) not null default 0,
  court_price_60 numeric(12,2) not null default 0,
  court_price_90 numeric(12,2) not null default 0,
  tournament_entry_price numeric(12,2) not null default 0,
  open_match_player_price numeric(12,2) not null default 0,
  open_match_court_cost_60 numeric(12,2) not null default 0,
  open_match_court_cost_90 numeric(12,2) not null default 0,
  singleton_key text not null default 'main' unique,
  updated_at timestamptz not null default now()
);
create table if not exists public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('INGRESO','EGRESO')),
  category text not null,
  concept text not null,
  amount numeric(12,2) not null check (amount >= 0),
  transaction_date date not null default current_date,
  duration_minutes integer check (duration_minutes in (60,90)),
  court text,
  tournament_id uuid,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.club_financial_config enable row level security;
alter table public.financial_transactions enable row level security;
drop policy if exists club_financial_config_read on public.club_financial_config;
revoke all on table public.club_financial_config from anon;
grant select, insert, update, delete on table public.club_financial_config to authenticated;
create policy club_financial_config_read on public.club_financial_config for select to authenticated using (true);
drop policy if exists club_financial_config_write on public.club_financial_config;
create policy club_financial_config_write on public.club_financial_config for all to authenticated using (true) with check (true);
drop policy if exists financial_transactions_read on public.financial_transactions;
revoke all on table public.financial_transactions from anon;
grant select, insert, update, delete on table public.financial_transactions to authenticated;
create policy financial_transactions_read on public.financial_transactions for select to authenticated using (true);
drop policy if exists financial_transactions_write on public.financial_transactions;
create policy financial_transactions_write on public.financial_transactions for all to authenticated using (true) with check (true);

alter table public.club_financial_config
  add column if not exists public_show_court_prices boolean not null default true,
  add column if not exists public_show_tournament_price boolean not null default true,
  add column if not exists public_show_open_match_price boolean not null default true,
  add column if not exists public_show_prize boolean not null default true,
  add column if not exists public_show_registration_price boolean not null default true;

-- Automatización financiera: cada movimiento puede quedar vinculado a su origen.
alter table public.financial_transactions
  add column if not exists source_type text,
  add column if not exists source_id text,
  add column if not exists source_key text;

create unique index if not exists financial_transactions_source_key_uidx
  on public.financial_transactions(source_key)
  where source_key is not null;

create index if not exists financial_transactions_source_type_idx
  on public.financial_transactions(source_type);

create index if not exists financial_transactions_transaction_date_idx
  on public.financial_transactions(transaction_date);

-- Medio de pago para separar caja física y cuenta bancaria.
alter table public.financial_transactions add column if not exists payment_method text not null default 'EFECTIVO' check (payment_method in ('EFECTIVO','TRANSFERENCIA_BANCARIA'));
create index if not exists financial_transactions_payment_method_idx on public.financial_transactions(payment_method);

-- Cierres y arqueos de caja.
create table if not exists public.cash_closings (id uuid primary key default gen_random_uuid(), closing_date date not null default current_date, expected_cash numeric(12,2) not null default 0, counted_cash numeric(12,2) not null default 0, difference numeric(12,2) not null default 0, notes text, created_at timestamptz not null default now());
alter table public.cash_closings enable row level security;
drop policy if exists cash_closings_read on public.cash_closings; revoke all on table public.cash_closings from anon;
grant select, insert, update, delete on table public.cash_closings to authenticated;
create policy cash_closings_read on public.cash_closings for select to authenticated using (true);
drop policy if exists cash_closings_write on public.cash_closings; create policy cash_closings_write on public.cash_closings for all to authenticated using (true) with check (true);
create index if not exists cash_closings_date_idx on public.cash_closings(closing_date);
