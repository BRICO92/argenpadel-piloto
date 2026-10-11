-- Reduce unnecessary SQL privileges without changing row-level application access.
-- RLS continues to govern SELECT/INSERT/UPDATE/DELETE; this migration deliberately
-- preserves those grants and only removes table capabilities not needed by PostgREST.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Keep future tables aligned with the same least-privilege policy. Supabase projects
-- may create public objects under either owner role, so cover both default ACL owners.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;
