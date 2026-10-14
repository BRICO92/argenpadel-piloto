-- Keep browser/PostgREST entry points as SECURITY INVOKER wrappers while moving
-- privileged implementations out of the exposed public schema.
ALTER FUNCTION public.generate_tournament_sessions(uuid, date, integer, integer) SET SCHEMA private;
ALTER FUNCTION public.lock_match_score(uuid, uuid) SET SCHEMA private;
ALTER FUNCTION public.record_match_point(uuid, public.match_side, uuid) SET SCHEMA private;
ALTER FUNCTION public.undo_last_match_point(uuid) SET SCHEMA private;

-- Private implementations remain callable only by authenticated sessions; the
-- private schema is intentionally excluded from Supabase's exposed Data API schemas.
REVOKE ALL ON FUNCTION private.generate_tournament_sessions(uuid, date, integer, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.lock_match_score(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.record_match_point(uuid, public.match_side, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.undo_last_match_point(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.generate_tournament_sessions(uuid, date, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION private.lock_match_score(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.record_match_point(uuid, public.match_side, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.undo_last_match_point(uuid) TO authenticated;

CREATE FUNCTION public.generate_tournament_sessions(
  p_tournament_id uuid,
  p_start_date date,
  p_weeks integer,
  p_weekday integer DEFAULT 0
)
RETURNS integer
LANGUAGE sql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT private.generate_tournament_sessions(
    p_tournament_id, p_start_date, p_weeks, p_weekday
  );
$function$;

CREATE FUNCTION public.lock_match_score(
  p_match_id uuid,
  p_finalized_by uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT private.lock_match_score(p_match_id, p_finalized_by);
$function$;

CREATE FUNCTION public.record_match_point(
  p_match_id uuid,
  p_winning_side public.match_side,
  p_created_by uuid DEFAULT auth.uid()
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT private.record_match_point(p_match_id, p_winning_side, p_created_by);
$function$;

CREATE FUNCTION public.undo_last_match_point(p_match_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT private.undo_last_match_point(p_match_id);
$function$;

-- CREATE FUNCTION grants EXECUTE to PUBLIC by default; close that implicit grant.
REVOKE ALL ON FUNCTION public.generate_tournament_sessions(uuid, date, integer, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.lock_match_score(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_match_point(uuid, public.match_side, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.undo_last_match_point(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.generate_tournament_sessions(uuid, date, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lock_match_score(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_match_point(uuid, public.match_side, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.undo_last_match_point(uuid) TO authenticated;
