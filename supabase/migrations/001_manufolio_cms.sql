-- ============================================================================
-- MANUFOLIO CMS — SUPABASE POSTGRESQL SCHEMA, STORAGE BUCKETS & RLS POLICIES
-- Run this migration in your Supabase SQL Editor to enable shared CMS persistence.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Authorized Administrator Registry
-- After creating your admin user in Supabase Auth -> Users, insert their user_id & email here.
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE user_id = auth.uid()
  );
$$;

-- Shared updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 2. Certificates
CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  issuing_organization TEXT NOT NULL DEFAULT '',
  issue_date TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'General',
  description TEXT NOT NULL DEFAULT '',
  credential_url TEXT NOT NULL DEFAULT '',
  file_url TEXT NOT NULL DEFAULT '',
  file_type TEXT NOT NULL DEFAULT 'pdf',
  storage_path TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  thumbnail_storage_path TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_certificates_published_order
  ON public.certificates (is_published, display_order);

CREATE TRIGGER trg_certificates_updated_at
  BEFORE UPDATE ON public.certificates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Resume Versions
CREATE TABLE IF NOT EXISTS public.resume_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  storage_path TEXT NOT NULL DEFAULT '',
  file_type TEXT NOT NULL DEFAULT 'application/pdf',
  file_size BIGINT NOT NULL DEFAULT 0,
  version TEXT NOT NULL DEFAULT 'v1.0',
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_resume_single_active
  ON public.resume_versions (is_active)
  WHERE is_active = TRUE;

-- 4. Education
CREATE TABLE IF NOT EXISTS public.education (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  num TEXT NOT NULL DEFAULT '01',
  institution TEXT NOT NULL,
  degree TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL DEFAULT '',
  end_date TEXT NOT NULL DEFAULT '',
  current_status TEXT NOT NULL DEFAULT '',
  cgpa TEXT NOT NULL DEFAULT '',
  metrics TEXT NOT NULL DEFAULT '',
  achievements TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_education_published_order
  ON public.education (is_published, display_order);

CREATE TRIGGER trg_education_updated_at
  BEFORE UPDATE ON public.education
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE,
  title TEXT NOT NULL,
  short_description TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Software',
  technologies TEXT[] NOT NULL DEFAULT '{}',
  github_url TEXT NOT NULL DEFAULT '',
  live_url TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  image_storage_path TEXT NOT NULL DEFAULT '',
  screenshots JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_ppt_id UUID,
  ppt_embed TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL DEFAULT '',
  completion_date TEXT NOT NULL DEFAULT '',
  project_status TEXT NOT NULL DEFAULT 'active',
  placeholder_tag TEXT NOT NULL DEFAULT '',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_published_order
  ON public.projects (is_published, display_order);

CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Presentations (PPT / PPTX / PDF)
CREATE TABLE IF NOT EXISTS public.presentations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  file_url TEXT NOT NULL DEFAULT '',
  storage_path TEXT NOT NULL DEFAULT '',
  file_type TEXT NOT NULL DEFAULT 'application/pdf',
  file_size BIGINT NOT NULL DEFAULT 0,
  thumbnail_url TEXT NOT NULL DEFAULT '',
  thumbnail_storage_path TEXT NOT NULL DEFAULT '',
  related_project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_presentations_published_order
  ON public.presentations (is_published, display_order);

CREATE TRIGGER trg_presentations_updated_at
  BEFORE UPDATE ON public.presentations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. External Links
CREATE TABLE IF NOT EXISTS public.external_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'GitHub repositories',
  related_project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_external_links_published_order
  ON public.external_links (is_published, display_order);

CREATE TRIGGER trg_external_links_updated_at
  BEFORE UPDATE ON public.external_links
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Contact Messages (Portfolio submissions + synced Gmail inbox metadata)
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name TEXT NOT NULL,
  sender_email TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT 'General Inquiry',
  phone TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_status BOOLEAN NOT NULL DEFAULT FALSE,
  source TEXT NOT NULL DEFAULT 'portfolio_form'
    CHECK (source IN ('portfolio_form', 'gmail_inbox', 'matched')),
  external_message_id TEXT UNIQUE,
  gmail_thread_id TEXT NOT NULL DEFAULT '',
  raw_headers JSONB NOT NULL DEFAULT '{}'::jsonb,
  delivery_status TEXT NOT NULL DEFAULT 'SAVED'
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_received_at
  ON public.contact_messages (received_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_messages_read_status
  ON public.contact_messages (read_status);

-- 9. Portfolio Global Settings & About Content
CREATE TABLE IF NOT EXISTS public.portfolio_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_portfolio_settings_updated_at
  BEFORE UPDATE ON public.portfolio_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.education ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presentations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_settings ENABLE ROW LEVEL SECURITY;

-- Admin registry: only admins can read
CREATE POLICY "Admins read admin registry"
  ON public.admin_users FOR SELECT
  USING (public.is_admin());

-- Public read-only access for published CMS records
CREATE POLICY "Public read published certificates"
  ON public.certificates FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "Public read active resume"
  ON public.resume_versions FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Public read published education"
  ON public.education FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "Public read published projects"
  ON public.projects FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "Public read published presentations"
  ON public.presentations FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "Public read published external links"
  ON public.external_links FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "Public read portfolio settings"
  ON public.portfolio_settings FOR SELECT
  USING (TRUE);

-- Admin-only mutations on CMS tables
CREATE POLICY "Admins manage certificates"
  ON public.certificates FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage resume_versions"
  ON public.resume_versions FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage education"
  ON public.education FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage projects"
  ON public.projects FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage presentations"
  ON public.presentations FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage external_links"
  ON public.external_links FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage portfolio_settings"
  ON public.portfolio_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Contact messages: Visitors may submit via portfolio_form only; ONLY admins may read/update/delete
CREATE POLICY "Public submit portfolio contact messages"
  ON public.contact_messages FOR INSERT
  WITH CHECK (source = 'portfolio_form');

CREATE POLICY "Admins read and manage messages"
  ON public.contact_messages FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins update messages"
  ON public.contact_messages FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete messages"
  ON public.contact_messages FOR DELETE
  USING (public.is_admin());

-- ============================================================================
-- STORAGE BUCKETS & POLICIES
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('portfolio-certificates', 'portfolio-certificates', TRUE),
  ('portfolio-resumes', 'portfolio-resumes', TRUE),
  ('portfolio-projects', 'portfolio-projects', TRUE),
  ('portfolio-presentations', 'portfolio-presentations', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read CMS storage objects"
  ON storage.objects FOR SELECT
  USING (
    bucket_id IN (
      'portfolio-certificates',
      'portfolio-resumes',
      'portfolio-projects',
      'portfolio-presentations'
    )
  );

CREATE POLICY "Admins upload CMS storage objects"
  ON storage.objects FOR INSERT
  WITH CHECK (
    public.is_admin()
    AND bucket_id IN (
      'portfolio-certificates',
      'portfolio-resumes',
      'portfolio-projects',
      'portfolio-presentations'
    )
  );

CREATE POLICY "Admins update CMS storage objects"
  ON storage.objects FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete CMS storage objects"
  ON storage.objects FOR DELETE
  USING (public.is_admin());
