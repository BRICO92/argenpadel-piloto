-- ARGENPADEL: proteger los RPC que mutan marcadores de organizaciones.
-- Solo moderadores/administradores de la organización pueden cargar, deshacer o cerrar puntos.
-- Los argumentos p_created_by y p_finalized_by se conservan por compatibilidad, pero no son confiables.

create or replace function public.record_match_point(
  p_match_id uuid,
  p_winning_side public.match_side,
  p_created_by uuid default auth.uid()
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_point_number integer;
  v_id uuid;
  v_org_id uuid;
  v_score_locked boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  v_org_id := public.match_org_id(p_match_id);
  if v_org_id is null or not public.can_moderate_org(v_org_id) then
    raise exception 'Not authorized to record match points';
  end if;

  select m.score_locked
    into v_score_locked
  from public.matches m
  where m.id = p_match_id
  for update;

  if not found then
    raise exception 'Match not found';
  end if;
  if v_score_locked then
    raise exception 'El marcador está cerrado';
  end if;

  select coalesce(max(point_number), 0) + 1
    into v_point_number
  from public.match_point_events
  where match_id = p_match_id;

  insert into public.match_point_events (
    match_id, set_number, point_number, winning_side, created_by
  ) values (
    p_match_id, 1, v_point_number, p_winning_side, auth.uid()
  )
  returning id into v_id;

  update public.matches
  set points_a = (
        select count(*) from public.match_point_events
        where match_id = p_match_id and winning_side = 'A'
      ),
      points_b = (
        select count(*) from public.match_point_events
        where match_id = p_match_id and winning_side = 'B'
      ),
      updated_at = now()
  where id = p_match_id and score_locked = false;

  return v_id;
end;
$function$;

create or replace function public.undo_last_match_point(p_match_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_id uuid;
  v_org_id uuid;
  v_score_locked boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  v_org_id := public.match_org_id(p_match_id);
  if v_org_id is null or not public.can_moderate_org(v_org_id) then
    raise exception 'Not authorized to undo match points';
  end if;

  select m.score_locked
    into v_score_locked
  from public.matches m
  where m.id = p_match_id
  for update;

  if not found then
    raise exception 'Match not found';
  end if;
  if v_score_locked then
    raise exception 'El marcador está cerrado';
  end if;

  select id into v_id
  from public.match_point_events
  where match_id = p_match_id
  order by created_at desc, point_number desc
  limit 1;

  if v_id is null then
    return false;
  end if;

  delete from public.match_point_events where id = v_id;

  update public.matches
  set points_a = (
        select count(*) from public.match_point_events
        where match_id = p_match_id and winning_side = 'A'
      ),
      points_b = (
        select count(*) from public.match_point_events
        where match_id = p_match_id and winning_side = 'B'
      ),
      updated_at = now()
  where id = p_match_id and score_locked = false;

  return true;
end;
$function$;

create or replace function public.lock_match_score(
  p_match_id uuid,
  p_finalized_by uuid default auth.uid()
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_org_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  v_org_id := public.match_org_id(p_match_id);
  if v_org_id is null or not public.can_moderate_org(v_org_id) then
    raise exception 'Not authorized to finalize match scores';
  end if;

  update public.matches
  set score_locked = true,
      finalized_at = coalesce(finalized_at, now()),
      finalized_by = auth.uid(),
      updated_at = now()
  where id = p_match_id
    and score_locked = false;

  return found;
end;
$function$;

-- Eliminar ejecución anónima y el permiso heredado de PUBLIC.
revoke execute on function public.record_match_point(uuid, public.match_side, uuid) from public, anon;
revoke execute on function public.undo_last_match_point(uuid) from public, anon;
revoke execute on function public.lock_match_score(uuid, uuid) from public, anon;

grant execute on function public.record_match_point(uuid, public.match_side, uuid) to authenticated, service_role;
grant execute on function public.undo_last_match_point(uuid) to authenticated, service_role;
grant execute on function public.lock_match_score(uuid, uuid) to authenticated, service_role;
