-- Remove direct anonymous write privileges from public tables and views.
-- RLS remains the row-level authorization boundary for authenticated users.
-- The only intentional anonymous writes are aggregate banner analytics.
DO $migration$
DECLARE
  relation record;
BEGIN
  FOR relation IN
    SELECT n.nspname, c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p', 'v')
  LOOP
    EXECUTE format(
      'REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE %I.%I FROM anon',
      relation.nspname,
      relation.relname
    );
  END LOOP;
END;
$migration$;

-- Keep only the two explicitly public, write-only analytics endpoints.
GRANT INSERT ON TABLE public.banner_clicks, public.banner_impressions TO anon;

-- Prevent future tables created by the migration owner from inheriting
-- anonymous write privileges. Authenticated grants are intentionally untouched.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon;
