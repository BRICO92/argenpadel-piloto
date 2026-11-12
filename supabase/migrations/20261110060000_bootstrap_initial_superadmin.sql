-- One-time, email-bound bootstrap for the first platform superadmin.
-- It does not write auth.users or trust user-editable metadata. The invited
-- account must first complete Supabase's verified email flow.
CREATE OR REPLACE FUNCTION public.bootstrap_initial_superadmin(
  p_organization_name text,
  p_organization_slug text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text;
  v_organization_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = '42501';
  END IF;

  -- Serialize all attempts so two concurrent first-admin requests cannot pass
  -- the empty-database check at the same time.
  PERFORM pg_advisory_xact_lock(hashtext('argenpadel:first-superadmin-bootstrap'));

  SELECT lower(u.email)
    INTO v_email
  FROM auth.users AS u
  WHERE u.id = v_user_id
    AND u.email_confirmed_at IS NOT NULL
  FOR UPDATE;

  IF v_email IS DISTINCT FROM 'briancoceresf@gmail.com' THEN
    RAISE EXCEPTION 'The verified bootstrap account is not authorized'
      USING ERRCODE = '42501';
  END IF;

  -- The Edge Function checks this before issuing the link; repeat it in
  -- the database transaction so a second Auth identity cannot slip between
  -- link generation and the one-time organization bootstrap.
  IF (SELECT count(*) FROM auth.users) <> 1 THEN
    RAISE EXCEPTION 'Initial superadmin bootstrap requires exactly one Auth user'
      USING ERRCODE = '42501';
  END IF;

  IF EXISTS (SELECT 1 FROM public.organization_members)
     OR EXISTS (SELECT 1 FROM public.organizations) THEN
    RAISE EXCEPTION 'Initial superadmin bootstrap is available only on a pristine organization database'
      USING ERRCODE = '42501';
  END IF;

  IF p_organization_name IS NULL
     OR length(btrim(p_organization_name)) < 2
     OR length(btrim(p_organization_name)) > 100 THEN
    RAISE EXCEPTION 'Organization name must contain between 2 and 100 characters'
      USING ERRCODE = '22023';
  END IF;

  IF p_organization_slug IS NULL
     OR p_organization_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     OR length(p_organization_slug) > 80 THEN
    RAISE EXCEPTION 'Organization slug is invalid'
      USING ERRCODE = '22023';
  END IF;

  -- organization_members.user_id references profiles(id). No auth.users
  -- trigger creates this row in the current project, so bootstrap it explicitly.
  INSERT INTO public.profiles (id, display_name)
  SELECT v_user_id,
         COALESCE(
           NULLIF(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
           NULLIF(btrim(u.raw_user_meta_data ->> 'name'), ''),
           split_part(u.email, '@', 1)
         )
  FROM auth.users AS u
  WHERE u.id = v_user_id
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.organizations (name, slug)
  VALUES (btrim(p_organization_name), p_organization_slug)
  RETURNING id INTO v_organization_id;

  INSERT INTO public.organization_members (organization_id, user_id, role)
  VALUES (v_organization_id, v_user_id, 'superadmin'::public.app_role);

  RETURN v_organization_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.bootstrap_initial_superadmin(text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bootstrap_initial_superadmin(text, text)
  TO authenticated;

COMMENT ON FUNCTION public.bootstrap_initial_superadmin(text, text) IS
  'One-time first-tenant bootstrap. Requires a confirmed briancoceresf@gmail.com Auth identity and a pristine organization database.';
