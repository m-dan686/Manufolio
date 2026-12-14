-- ============================================================================
-- MANUFOLIO EVENT GALLERY — TABLE, INDEXES, STORAGE BUCKET & STRICT RLS
-- Run this migration in your Supabase Dashboard -> SQL Editor.
-- Uses existing public.is_admin() and public.set_updated_at() helpers.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Event Gallery Photographs Table
CREATE TABLE IF NOT EXISTS public.gallery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NULL,
  title TEXT NOT NULL,
  description TEXT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Hackathons',
  image_path TEXT NOT NULL,
  image_url TEXT NOT NULL,
  thumbnail_path TEXT NULL DEFAULT '',
  thumbnail_url TEXT NULL DEFAULT '',
  original_filename TEXT NULL DEFAULT '',
  mime_type TEXT NULL DEFAULT 'image/webp',
  file_size BIGINT NOT NULL DEFAULT 0,
  event_date DATE NULL,
  location TEXT NULL DEFAULT '',
  event_role TEXT NULL DEFAULT '',
  caption TEXT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_gallery_title_nonempty CHECK (char_length(btrim(title)) > 0),
  CONSTRAINT chk_gallery_category_nonempty CHECK (char_length(btrim(category)) > 0),
  CONSTRAINT chk_gallery_image_path_nonempty CHECK (char_length(btrim(image_path)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_gallery_published_order
  ON public.gallery_items (is_published, display_order, event_date DESC NULLS LAST, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_gallery_event_id
  ON public.gallery_items (event_id);

CREATE INDEX IF NOT EXISTS idx_gallery_category
  ON public.gallery_items (category);

DROP TRIGGER IF EXISTS trg_gallery_items_updated_at ON public.gallery_items;
CREATE TRIGGER trg_gallery_items_updated_at
  BEFORE UPDATE ON public.gallery_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Row Level Security for public.gallery_items
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published gallery items" ON public.gallery_items;
CREATE POLICY "Public read published gallery items"
  ON public.gallery_items FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins insert gallery items" ON public.gallery_items;
CREATE POLICY "Admins insert gallery items"
  ON public.gallery_items FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins update gallery items" ON public.gallery_items;
CREATE POLICY "Admins update gallery items"
  ON public.gallery_items FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins delete gallery items" ON public.gallery_items;
CREATE POLICY "Admins delete gallery items"
  ON public.gallery_items FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 3. Dedicated Storage Bucket & Bucket-Scoped RLS Policies
INSERT INTO storage.buckets (id, name, public)
VALUES ('portfolio-gallery', 'portfolio-gallery', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read portfolio gallery objects" ON storage.objects;
CREATE POLICY "Public read portfolio gallery objects"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'portfolio-gallery');

DROP POLICY IF EXISTS "Admins upload portfolio gallery objects" ON storage.objects;
CREATE POLICY "Admins upload portfolio gallery objects"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    AND bucket_id = 'portfolio-gallery'
  );

DROP POLICY IF EXISTS "Admins update portfolio gallery objects" ON storage.objects;
CREATE POLICY "Admins update portfolio gallery objects"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    AND bucket_id = 'portfolio-gallery'
  )
  WITH CHECK (
    public.is_admin()
    AND bucket_id = 'portfolio-gallery'
  );

DROP POLICY IF EXISTS "Admins delete portfolio gallery objects" ON storage.objects;
CREATE POLICY "Admins delete portfolio gallery objects"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    public.is_admin()
    AND bucket_id = 'portfolio-gallery'
  );
