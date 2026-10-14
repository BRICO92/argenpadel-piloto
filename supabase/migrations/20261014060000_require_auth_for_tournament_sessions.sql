-- Require a real Supabase-authenticated user before running this SECURITY DEFINER RPC.
-- Organization authorization remains enforced by private.can_manage_org below.
CREATE OR REPLACE FUNCTION public.generate_tournament_sessions(
  p_tournament_id uuid,
  p_start_date date,
  p_weeks integer,
  p_weekday integer DEFAULT 0
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  i integer;
  d date;
  inserted_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT private.can_manage_org(
    (SELECT organization_id FROM public.tournaments WHERE id = p_tournament_id)
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_weeks < 1 OR p_weeks > 52 THEN
    RAISE EXCEPTION 'p_weeks must be between 1 and 52';
  END IF;

  FOR i IN 1..p_weeks LOOP
    d := p_start_date + ((i - 1) * 7);
    INSERT INTO public.tournament_sessions(
      tournament_id, week_number, session_number, name, scheduled_date
    )
    VALUES (
      p_tournament_id, i, i, 'Fecha ' || i, d
    )
    ON CONFLICT (tournament_id, week_number) DO NOTHING;

    IF FOUND THEN
      inserted_count := inserted_count + 1;
    END IF;
  END LOOP;

  UPDATE public.tournaments
  SET duration_mode = 'WEEKLY_LEAGUE',
      weeks_count = p_weeks,
      starts_at = coalesce(starts_at, p_start_date::timestamptz),
      ends_at = coalesce(ends_at, (p_start_date + ((p_weeks - 1) * 7))::timestamptz)
  WHERE id = p_tournament_id;

  RETURN inserted_count;
END;
$function$;
