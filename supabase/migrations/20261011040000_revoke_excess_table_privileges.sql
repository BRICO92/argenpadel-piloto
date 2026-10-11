-- Reduce unnecessary SQL privileges without changing row-level application access.
-- RLS continues to govern SELECT/INSERT/UPDATE/DELETE; this migration deliberately
-- preserves those grants and only removes table capabilities not needed by PostgREST.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- The Supabase migration connection runs as postgres, which is not a member of
-- supabase_admin in this project. Altering another role's default ACL would fail.
-- Therefore, harden future tables created by the migration role here; default ACLs
-- owned by supabase_admin remain a separately tracked item requiring authorized access.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;
