-- ARGENPADEL · endurecimiento incremental de datos financieros
-- La migración original ya puede estar aplicada en producción; este archivo
-- garantiza que el cambio de RLS se ejecute como una nueva versión.

alter table public.club_financial_config enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.cash_closings enable row level security;

revoke all on table public.club_financial_config from anon;
revoke all on table public.financial_transactions from anon;
revoke all on table public.cash_closings from anon;

grant select, insert, update, delete on table public.club_financial_config to authenticated;
grant select, insert, update, delete on table public.financial_transactions to authenticated;
grant select, insert, update, delete on table public.cash_closings to authenticated;

drop policy if exists club_financial_config_read on public.club_financial_config;
drop policy if exists club_financial_config_write on public.club_financial_config;
create policy club_financial_config_read
  on public.club_financial_config for select to authenticated using (true);
create policy club_financial_config_write
  on public.club_financial_config for all to authenticated using (true) with check (true);

drop policy if exists financial_transactions_read on public.financial_transactions;
drop policy if exists financial_transactions_write on public.financial_transactions;
create policy financial_transactions_read
  on public.financial_transactions for select to authenticated using (true);
create policy financial_transactions_write
  on public.financial_transactions for all to authenticated using (true) with check (true);

drop policy if exists cash_closings_read on public.cash_closings;
drop policy if exists cash_closings_write on public.cash_closings;
create policy cash_closings_read
  on public.cash_closings for select to authenticated using (true);
create policy cash_closings_write
  on public.cash_closings for all to authenticated using (true) with check (true);
