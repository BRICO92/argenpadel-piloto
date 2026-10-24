-- Remove SELECT policies that duplicate the same admin predicate in FOR ALL policies.
-- Authorization remains unchanged: only authenticated users with app_metadata.role=admin pass.
DROP POLICY IF EXISTS club_financial_config_read ON public.club_financial_config;
DROP POLICY IF EXISTS financial_transactions_read ON public.financial_transactions;
