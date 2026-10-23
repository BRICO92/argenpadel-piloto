-- Remove redundant SELECT authorization overlap without changing effective access.
-- The existing public-read policy permits SELECT on every round; keep that behavior.
-- Writes remain restricted to users who can manage the round's tournament organization.
BEGIN;

DROP POLICY IF EXISTS americano_rounds_manage ON public.americano_rounds;
DROP POLICY IF EXISTS americano_rounds_public_read ON public.americano_rounds;

CREATE POLICY americano_rounds_manage_insert
ON public.americano_rounds
AS PERMISSIVE
FOR INSERT
TO public
WITH CHECK (
  private.can_manage_org((
    SELECT t.organization_id
    FROM public.americano_configs ac
    JOIN public.tournament_categories tc ON tc.id = ac.tournament_category_id
    JOIN public.tournaments t ON t.id = tc.tournament_id
    WHERE ac.id = americano_rounds.americano_config_id
  ))
);

CREATE POLICY americano_rounds_manage_update
ON public.americano_rounds
AS PERMISSIVE
FOR UPDATE
TO public
USING (
  private.can_manage_org((
    SELECT t.organization_id
    FROM public.americano_configs ac
    JOIN public.tournament_categories tc ON tc.id = ac.tournament_category_id
    JOIN public.tournaments t ON t.id = tc.tournament_id
    WHERE ac.id = americano_rounds.americano_config_id
  ))
)
WITH CHECK (
  private.can_manage_org((
    SELECT t.organization_id
    FROM public.americano_configs ac
    JOIN public.tournament_categories tc ON tc.id = ac.tournament_category_id
    JOIN public.tournaments t ON t.id = tc.tournament_id
    WHERE ac.id = americano_rounds.americano_config_id
  ))
);

CREATE POLICY americano_rounds_manage_delete
ON public.americano_rounds
AS PERMISSIVE
FOR DELETE
TO public
USING (
  private.can_manage_org((
    SELECT t.organization_id
    FROM public.americano_configs ac
    JOIN public.tournament_categories tc ON tc.id = ac.tournament_category_id
    JOIN public.tournaments t ON t.id = tc.tournament_id
    WHERE ac.id = americano_rounds.americano_config_id
  ))
);

CREATE POLICY americano_rounds_public_read
ON public.americano_rounds
AS PERMISSIVE
FOR SELECT
TO public
USING (true);

COMMIT;
