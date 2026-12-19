-- CampusOne migration 003
-- Academic Repository (folders + files), Community section, Web Push, new permissions.
-- Safe to run more than once (idempotent). Run it in the Supabase SQL Editor.
-- Prerequisites: migrations 001 and 002 have already been applied.

-- ============================================================================
-- 1. Community posting permission (only a Super Admin can change this flag)
-- ============================================================================
ALTER TABLE public.campusone_profiles
  ADD COLUMN IF NOT EXISTS can_post_community boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.campusone_can_post_community()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.campusone_profiles
    WHERE id = auth.uid()
      AND (role = 'super_admin' OR can_post_community = true)
  );
$$;

-- ============================================================================
-- 2. Subjects can now be added / edited / removed by Repository Admins too
-- ============================================================================
DROP POLICY IF EXISTS "campusone_subjects_insert_admin" ON public.campusone_subjects;
DROP POLICY IF EXISTS "campusone_subjects_update_admin" ON public.campusone_subjects;
DROP POLICY IF EXISTS "campusone_subjects_delete_admin" ON public.campusone_subjects;
DROP POLICY IF EXISTS "campusone_subjects_insert_repo_admin" ON public.campusone_subjects;
DROP POLICY IF EXISTS "campusone_subjects_update_repo_admin" ON public.campusone_subjects;
DROP POLICY IF EXISTS "campusone_subjects_delete_repo_admin" ON public.campusone_subjects;

CREATE POLICY "campusone_subjects_insert_repo_admin"
  ON public.campusone_subjects FOR INSERT
  TO authenticated
  WITH CHECK (public.campusone_is_repo_admin_or_super());

CREATE POLICY "campusone_subjects_update_repo_admin"
  ON public.campusone_subjects FOR UPDATE
  TO authenticated
  USING (public.campusone_is_repo_admin_or_super())
  WITH CHECK (public.campusone_is_repo_admin_or_super());

-- Deleting a subject that still has notes, papers, folders or files is blocked
-- by the ON DELETE RESTRICT foreign keys below ("block until it's empty").
CREATE POLICY "campusone_subjects_delete_repo_admin"
  ON public.campusone_subjects FOR DELETE
  TO authenticated
  USING (public.campusone_is_repo_admin_or_super());

-- ============================================================================
-- 3. Academic Repository: nested folders and files per subject
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.campusone_repo_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.campusone_subjects(id) ON DELETE RESTRICT,
  parent_id uuid REFERENCES public.campusone_repo_folders(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  created_by uuid REFERENCES public.campusone_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- No two sibling folders may share a name (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS uq_campusone_repo_folders_sibling_name
  ON public.campusone_repo_folders (
    subject_id,
    COALESCE(parent_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(name)
  );
CREATE INDEX IF NOT EXISTS idx_campusone_repo_folders_parent
  ON public.campusone_repo_folders (subject_id, parent_id);

CREATE TABLE IF NOT EXISTS public.campusone_repo_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.campusone_subjects(id) ON DELETE RESTRICT,
  folder_id uuid REFERENCES public.campusone_repo_folders(id) ON DELETE RESTRICT,
  title text NOT NULL,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint,
  mime_type text,
  uploaded_by uuid REFERENCES public.campusone_profiles(id) ON DELETE SET NULL,
  uploader_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_campusone_repo_files_folder
  ON public.campusone_repo_files (subject_id, folder_id, created_at DESC);

-- Integrity guards: a folder/file can only live inside its own subject,
-- and folders/files cannot be silently moved between subjects.
CREATE OR REPLACE FUNCTION public.campusone_repo_folder_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  parent_subject uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.subject_id IS DISTINCT FROM OLD.subject_id
       OR NEW.parent_id IS DISTINCT FROM OLD.parent_id THEN
      RAISE EXCEPTION 'Folders cannot be moved.';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.parent_id IS NOT NULL THEN
    SELECT subject_id INTO parent_subject
    FROM public.campusone_repo_folders
    WHERE id = NEW.parent_id;
    IF parent_subject IS DISTINCT FROM NEW.subject_id THEN
      RAISE EXCEPTION 'Parent folder belongs to a different subject.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_campusone_repo_folder_guard ON public.campusone_repo_folders;
CREATE TRIGGER trg_campusone_repo_folder_guard
  BEFORE INSERT OR UPDATE ON public.campusone_repo_folders
  FOR EACH ROW EXECUTE FUNCTION public.campusone_repo_folder_guard();

CREATE OR REPLACE FUNCTION public.campusone_repo_file_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  folder_subject uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.subject_id IS DISTINCT FROM OLD.subject_id
       OR NEW.folder_id IS DISTINCT FROM OLD.folder_id
       OR NEW.file_path IS DISTINCT FROM OLD.file_path THEN
      RAISE EXCEPTION 'Only the display title of a file can be changed.';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.folder_id IS NOT NULL THEN
    SELECT subject_id INTO folder_subject
    FROM public.campusone_repo_folders
    WHERE id = NEW.folder_id;
    IF folder_subject IS DISTINCT FROM NEW.subject_id THEN
      RAISE EXCEPTION 'Folder belongs to a different subject.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_campusone_repo_file_guard ON public.campusone_repo_files;
CREATE TRIGGER trg_campusone_repo_file_guard
  BEFORE INSERT OR UPDATE ON public.campusone_repo_files
  FOR EACH ROW EXECUTE FUNCTION public.campusone_repo_file_guard();

ALTER TABLE public.campusone_repo_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campusone_repo_files ENABLE ROW LEVEL SECURITY;

-- Everyone signed in can read; only Repository Admins / Super Admins can change.
DROP POLICY IF EXISTS "campusone_repo_folders_select" ON public.campusone_repo_folders;
CREATE POLICY "campusone_repo_folders_select"
  ON public.campusone_repo_folders FOR SELECT
  TO authenticated USING (public.campusone_is_user());

DROP POLICY IF EXISTS "campusone_repo_folders_insert" ON public.campusone_repo_folders;
CREATE POLICY "campusone_repo_folders_insert"
  ON public.campusone_repo_folders FOR INSERT
  TO authenticated
  WITH CHECK (public.campusone_is_repo_admin_or_super() AND created_by = auth.uid());

DROP POLICY IF EXISTS "campusone_repo_folders_update" ON public.campusone_repo_folders;
CREATE POLICY "campusone_repo_folders_update"
  ON public.campusone_repo_folders FOR UPDATE
  TO authenticated
  USING (public.campusone_is_repo_admin_or_super())
  WITH CHECK (public.campusone_is_repo_admin_or_super());

DROP POLICY IF EXISTS "campusone_repo_folders_delete" ON public.campusone_repo_folders;
CREATE POLICY "campusone_repo_folders_delete"
  ON public.campusone_repo_folders FOR DELETE
  TO authenticated USING (public.campusone_is_repo_admin_or_super());

DROP POLICY IF EXISTS "campusone_repo_files_select" ON public.campusone_repo_files;
CREATE POLICY "campusone_repo_files_select"
  ON public.campusone_repo_files FOR SELECT
  TO authenticated USING (public.campusone_is_user());

DROP POLICY IF EXISTS "campusone_repo_files_insert" ON public.campusone_repo_files;
CREATE POLICY "campusone_repo_files_insert"
  ON public.campusone_repo_files FOR INSERT
  TO authenticated
  WITH CHECK (public.campusone_is_repo_admin_or_super() AND uploaded_by = auth.uid());

DROP POLICY IF EXISTS "campusone_repo_files_update" ON public.campusone_repo_files;
CREATE POLICY "campusone_repo_files_update"
  ON public.campusone_repo_files FOR UPDATE
  TO authenticated
  USING (public.campusone_is_repo_admin_or_super())
  WITH CHECK (public.campusone_is_repo_admin_or_super());

DROP POLICY IF EXISTS "campusone_repo_files_delete" ON public.campusone_repo_files;
CREATE POLICY "campusone_repo_files_delete"
  ON public.campusone_repo_files FOR DELETE
  TO authenticated USING (public.campusone_is_repo_admin_or_super());

-- Per-subject counts for the subject cards (runs with the caller's permissions)
CREATE OR REPLACE FUNCTION public.campusone_repo_subject_stats()
RETURNS TABLE (subject_id uuid, file_count bigint, folder_count bigint)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT
    s.id,
    (SELECT count(*) FROM public.campusone_repo_files f WHERE f.subject_id = s.id),
    (SELECT count(*) FROM public.campusone_repo_folders d WHERE d.subject_id = s.id)
  FROM public.campusone_subjects s;
$$;

REVOKE ALL ON FUNCTION public.campusone_repo_subject_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.campusone_repo_subject_stats() TO authenticated;

-- ============================================================================
-- 4. Community section (notices + PDFs from permitted students)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.campusone_community_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  posted_by uuid REFERENCES public.campusone_profiles(id) ON DELETE SET NULL,
  poster_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.campusone_community_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint,
  posted_by uuid REFERENCES public.campusone_profiles(id) ON DELETE SET NULL,
  poster_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campusone_community_notices_created
  ON public.campusone_community_notices (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campusone_community_files_created
  ON public.campusone_community_files (created_at DESC);

DROP TRIGGER IF EXISTS trg_campusone_community_notices_updated_at ON public.campusone_community_notices;
CREATE TRIGGER trg_campusone_community_notices_updated_at
  BEFORE UPDATE ON public.campusone_community_notices
  FOR EACH ROW EXECUTE FUNCTION public.campusone_set_updated_at();

ALTER TABLE public.campusone_community_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campusone_community_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "campusone_community_notices_select" ON public.campusone_community_notices;
CREATE POLICY "campusone_community_notices_select"
  ON public.campusone_community_notices FOR SELECT
  TO authenticated USING (public.campusone_is_user());

DROP POLICY IF EXISTS "campusone_community_notices_insert" ON public.campusone_community_notices;
CREATE POLICY "campusone_community_notices_insert"
  ON public.campusone_community_notices FOR INSERT
  TO authenticated
  WITH CHECK (public.campusone_can_post_community() AND posted_by = auth.uid());

DROP POLICY IF EXISTS "campusone_community_notices_update" ON public.campusone_community_notices;
CREATE POLICY "campusone_community_notices_update"
  ON public.campusone_community_notices FOR UPDATE
  TO authenticated
  USING (
    public.campusone_is_super_admin()
    OR (public.campusone_can_post_community() AND posted_by = auth.uid())
  )
  WITH CHECK (
    public.campusone_is_super_admin()
    OR (public.campusone_can_post_community() AND posted_by = auth.uid())
  );

DROP POLICY IF EXISTS "campusone_community_notices_delete" ON public.campusone_community_notices;
CREATE POLICY "campusone_community_notices_delete"
  ON public.campusone_community_notices FOR DELETE
  TO authenticated
  USING (
    public.campusone_is_super_admin()
    OR (public.campusone_can_post_community() AND posted_by = auth.uid())
  );

DROP POLICY IF EXISTS "campusone_community_files_select" ON public.campusone_community_files;
CREATE POLICY "campusone_community_files_select"
  ON public.campusone_community_files FOR SELECT
  TO authenticated USING (public.campusone_is_user());

DROP POLICY IF EXISTS "campusone_community_files_insert" ON public.campusone_community_files;
CREATE POLICY "campusone_community_files_insert"
  ON public.campusone_community_files FOR INSERT
  TO authenticated
  WITH CHECK (public.campusone_can_post_community() AND posted_by = auth.uid());

DROP POLICY IF EXISTS "campusone_community_files_delete" ON public.campusone_community_files;
CREATE POLICY "campusone_community_files_delete"
  ON public.campusone_community_files FOR DELETE
  TO authenticated
  USING (
    public.campusone_is_super_admin()
    OR (public.campusone_can_post_community() AND posted_by = auth.uid())
  );

-- ============================================================================
-- 5. Web Push: browser subscriptions + a log that prevents duplicate sends
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.campusone_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.campusone_profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_campusone_push_subscriptions_user
  ON public.campusone_push_subscriptions (user_id);

ALTER TABLE public.campusone_push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Users may see / remove their own devices. Writes happen from the server only
-- (service role), which also lets a shared device switch between accounts.
DROP POLICY IF EXISTS "campusone_push_subscriptions_select_own" ON public.campusone_push_subscriptions;
CREATE POLICY "campusone_push_subscriptions_select_own"
  ON public.campusone_push_subscriptions FOR SELECT
  TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "campusone_push_subscriptions_delete_own" ON public.campusone_push_subscriptions;
CREATE POLICY "campusone_push_subscriptions_delete_own"
  ON public.campusone_push_subscriptions FOR DELETE
  TO authenticated USING (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.campusone_push_log (
  kind text NOT NULL,
  record_id uuid NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, record_id)
);
-- RLS on with NO policies: only the server's service-role key can touch this table.
ALTER TABLE public.campusone_push_log ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 6. Realtime: let the browser hear about changes without refreshing
--    (only "already added" is ignored; any other problem will show an error)
-- ============================================================================
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.campusone_notices;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.campusone_community_notices;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.campusone_community_files;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.campusone_faculty_notes;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.campusone_question_papers;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.campusone_repo_folders;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.campusone_repo_files;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- 7. Storage buckets + policies
--    campusone-repository : any file type, up to 50 MB (Supabase free-plan max)
--    campusone-community  : PDFs only, up to 25 MB
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('campusone-repository', 'campusone-repository', false, 52428800, NULL),
  ('campusone-community', 'campusone-community', false, 26214400, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE
  SET file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "campusone_storage_repo_community_select" ON storage.objects;
CREATE POLICY "campusone_storage_repo_community_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id IN ('campusone-repository', 'campusone-community')
    AND public.campusone_is_user()
  );

DROP POLICY IF EXISTS "campusone_storage_repository_insert" ON storage.objects;
CREATE POLICY "campusone_storage_repository_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'campusone-repository'
    AND public.campusone_is_repo_admin_or_super()
  );

DROP POLICY IF EXISTS "campusone_storage_repository_delete" ON storage.objects;
CREATE POLICY "campusone_storage_repository_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'campusone-repository'
    AND public.campusone_is_repo_admin_or_super()
  );

DROP POLICY IF EXISTS "campusone_storage_community_insert" ON storage.objects;
CREATE POLICY "campusone_storage_community_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'campusone-community'
    AND public.campusone_can_post_community()
  );

DROP POLICY IF EXISTS "campusone_storage_community_delete" ON storage.objects;
CREATE POLICY "campusone_storage_community_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'campusone-community'
    AND (
      public.campusone_is_super_admin()
      OR (public.campusone_can_post_community() AND owner = auth.uid())
    )
  );
