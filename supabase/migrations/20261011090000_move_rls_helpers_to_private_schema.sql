-- Keep RLS helper functions callable by policy evaluation, but remove them from
-- the PostgREST-exposed public schema so they are not directly callable as RPCs.
-- The private schema must remain excluded from Supabase's exposed API schemas.
CREATE SCHEMA IF NOT EXISTS private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;

ALTER FUNCTION public.can_manage_org(uuid) SET SCHEMA private;
ALTER FUNCTION public.can_moderate_org(uuid) SET SCHEMA private;
ALTER FUNCTION public.has_org_role(uuid, public.app_role[]) SET SCHEMA private;
ALTER FUNCTION public.is_org_member(uuid) SET SCHEMA private;
ALTER FUNCTION public.is_superadmin() SET SCHEMA private;
ALTER FUNCTION public.match_org_id(uuid) SET SCHEMA private;
ALTER FUNCTION public.tournament_category_org_id(uuid) SET SCHEMA private;

-- Update explicit helper references after moving the functions. CREATE OR REPLACE
-- preserves each function OID, so existing RLS policy dependencies remain intact.
CREATE OR REPLACE FUNCTION private.can_manage_org(p_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT private.is_superadmin()
      OR private.has_org_role(p_org, ARRAY['club_admin']::public.app_role[]);
$function$;

CREATE OR REPLACE FUNCTION private.can_moderate_org(p_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT private.is_superadmin()
      OR private.has_org_role(p_org, ARRAY['club_admin','moderator']::public.app_role[]);
$function$;

ALTER FUNCTION private.has_org_role(uuid, public.app_role[]) SET search_path = public, pg_temp;
ALTER FUNCTION private.is_org_member(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION private.is_superadmin() SET search_path = public, pg_temp;
ALTER FUNCTION private.match_org_id(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION private.tournament_category_org_id(uuid) SET search_path = public, pg_temp;

-- These authenticated RPCs retain their public endpoints, but their internal
-- authorization checks now call the private helpers after the schema move.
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

CREATE OR REPLACE FUNCTION public.lock_match_score(
  p_match_id uuid,
  p_finalized_by uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_org_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_org_id := private.match_org_id(p_match_id);
  IF v_org_id IS NULL OR NOT private.can_moderate_org(v_org_id) THEN
    RAISE EXCEPTION 'Not authorized to finalize match scores';
  END IF;

  UPDATE public.matches
  SET score_locked = true,
      finalized_at = coalesce(finalized_at, now()),
      finalized_by = auth.uid(),
      updated_at = now()
  WHERE id = p_match_id
    AND score_locked = false;

  RETURN FOUND;
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_match_point(
  p_match_id uuid,
  p_winning_side public.match_side,
  p_created_by uuid DEFAULT auth.uid()
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_point_number integer;
  v_id uuid;
  v_org_id uuid;
  v_score_locked boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_org_id := private.match_org_id(p_match_id);
  IF v_org_id IS NULL OR NOT private.can_moderate_org(v_org_id) THEN
    RAISE EXCEPTION 'Not authorized to record match points';
  END IF;

  SELECT m.score_locked
    INTO v_score_locked
  FROM public.matches m
  WHERE m.id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found';
  END IF;
  IF v_score_locked THEN
    RAISE EXCEPTION 'El marcador está cerrado';
  END IF;

  SELECT coalesce(max(point_number), 0) + 1
    INTO v_point_number
  FROM public.match_point_events
  WHERE match_id = p_match_id;

  INSERT INTO public.match_point_events (
    match_id, set_number, point_number, winning_side, created_by
  ) VALUES (
    p_match_id, 1, v_point_number, p_winning_side, auth.uid()
  )
  RETURNING id INTO v_id;

  UPDATE public.matches
  SET points_a = (
        SELECT count(*) FROM public.match_point_events
        WHERE match_id = p_match_id AND winning_side = 'A'
      ),
      points_b = (
        SELECT count(*) FROM public.match_point_events
        WHERE match_id = p_match_id AND winning_side = 'B'
      ),
      updated_at = now()
  WHERE id = p_match_id AND score_locked = false;

  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.undo_last_match_point(p_match_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_id uuid;
  v_org_id uuid;
  v_score_locked boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_org_id := private.match_org_id(p_match_id);
  IF v_org_id IS NULL OR NOT private.can_moderate_org(v_org_id) THEN
    RAISE EXCEPTION 'Not authorized to undo match points';
  END IF;

  SELECT m.score_locked
    INTO v_score_locked
  FROM public.matches m
  WHERE m.id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found';
  END IF;
  IF v_score_locked THEN
    RAISE EXCEPTION 'El marcador está cerrado';
  END IF;

  SELECT id INTO v_id
  FROM public.match_point_events
  WHERE match_id = p_match_id
  ORDER BY created_at DESC, point_number DESC
  LIMIT 1;

  IF v_id IS NULL THEN
    RETURN false;
  END IF;

  DELETE FROM public.match_point_events WHERE id = v_id;

  UPDATE public.matches
  SET points_a = (
        SELECT count(*) FROM public.match_point_events
        WHERE match_id = p_match_id AND winning_side = 'A'
      ),
      points_b = (
        SELECT count(*) FROM public.match_point_events
        WHERE match_id = p_match_id AND winning_side = 'B'
      ),
      updated_at = now()
  WHERE id = p_match_id AND score_locked = false;

  RETURN true;
END;
$function$;

-- Remove implicit PUBLIC execution, then preserve only the explicit grants needed
-- by existing RLS policies for anonymous/public reads and authenticated operations.
REVOKE ALL ON FUNCTION private.can_manage_org(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.can_moderate_org(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.has_org_role(uuid, public.app_role[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_org_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_superadmin() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.match_org_id(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.tournament_category_org_id(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION private.can_manage_org(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_moderate_org(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.has_org_role(uuid, public.app_role[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_org_member(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_superadmin() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.match_org_id(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.tournament_category_org_id(uuid) TO anon, authenticated, service_role;

COMMENT ON SCHEMA private IS
  'Internal ArgenPadel helpers; do not add this schema to Supabase PostgREST exposed schemas.';
