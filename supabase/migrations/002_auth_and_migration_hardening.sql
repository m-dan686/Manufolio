-- ============================================================================
-- MANUFOLIO PHASE 2 — ADMIN AUTHENTICATION & MIGRATION RLS HARDENING
-- Safe to run multiple times on top of 001_manufolio_cms.sql in Supabase SQL Editor.
-- ============================================================================

-- 1. Explicitly restrict public.admin_users table privileges so ordinary users
--    or anonymous callers can never insert, update, or delete admin records.
REVOKE ALL ON TABLE public.admin_users FROM PUBLIC, anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.admin_users FROM authenticated;
GRANT SELECT ON TABLE public.admin_users TO authenticated;

-- Re-assert strict admin-only SELECT policy on admin_users
DROP POLICY IF EXISTS "Admins read admin registry" ON public.admin_users;
CREATE POLICY "Admins read admin registry"
  ON public.admin_users FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- 2. Allow authenticated administrators to insert migrated/synced messages into contact_messages
DROP POLICY IF EXISTS "Admins insert messages" ON public.contact_messages;
CREATE POLICY "Admins insert messages"
  ON public.contact_messages FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

-- 3. Scope admin storage UPDATE/DELETE policies strictly to Manufolio buckets
DROP POLICY IF EXISTS "Admins update CMS storage objects" ON storage.objects;
CREATE POLICY "Admins update CMS storage objects"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    AND bucket_id IN (
      'portfolio-certificates',
      'portfolio-resumes',
      'portfolio-projects',
      'portfolio-presentations'
    )
  )
  WITH CHECK (
    public.is_admin()
    AND bucket_id IN (
      'portfolio-certificates',
      'portfolio-resumes',
      'portfolio-projects',
      'portfolio-presentations'
    )
  );

DROP POLICY IF EXISTS "Admins delete CMS storage objects" ON storage.objects;
CREATE POLICY "Admins delete CMS storage objects"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    public.is_admin()
    AND bucket_id IN (
      'portfolio-certificates',
      'portfolio-resumes',
      'portfolio-projects',
      'portfolio-presentations'
    )
  );
