-- CampusOne Row Level Security, Directory RPC, Realtime, and Storage Policies

-- Helper role functions (SECURITY DEFINER avoids infinite recursion on campusone_profiles RLS)
CREATE OR REPLACE FUNCTION public.campusone_current_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.campusone_profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.campusone_is_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.campusone_profiles WHERE id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.campusone_is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.campusone_current_role() = 'super_admin';
$$;

CREATE OR REPLACE FUNCTION public.campusone_is_faculty_or_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.campusone_current_role() IN ('faculty', 'super_admin');
$$;

CREATE OR REPLACE FUNCTION public.campusone_is_repo_admin_or_super()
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
      AND (role = 'super_admin' OR is_repo_admin = true)
  );
$$;

-- Safe Student Directory RPC (exposes ONLY non-private fields to authenticated CampusOne users)
CREATE OR REPLACE FUNCTION public.campusone_list_student_directory()
RETURNS TABLE (
  id uuid,
  full_name text,
  roll_number text,
  department text,
  academic_year text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.full_name, p.roll_number, p.department, p.academic_year, p.created_at
  FROM public.campusone_profiles p
  WHERE public.campusone_is_user()
    AND p.role = 'student'
  ORDER BY COALESCE(p.roll_number, ''), p.full_name ASC;
$$;

REVOKE ALL ON FUNCTION public.campusone_list_student_directory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.campusone_list_student_directory() TO authenticated;

-- Enable RLS on all CampusOne tables
ALTER TABLE public.campusone_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campusone_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campusone_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campusone_faculty_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campusone_question_papers ENABLE ROW LEVEL SECURITY;

-- Policies: campusone_profiles
DROP POLICY IF EXISTS "campusone_profiles_select_self_or_admin" ON public.campusone_profiles;
CREATE POLICY "campusone_profiles_select_self_or_admin"
  ON public.campusone_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.campusone_is_super_admin());

DROP POLICY IF EXISTS "campusone_profiles_insert_admin" ON public.campusone_profiles;
CREATE POLICY "campusone_profiles_insert_admin"
  ON public.campusone_profiles FOR INSERT
  TO authenticated
  WITH CHECK (public.campusone_is_super_admin());

DROP POLICY IF EXISTS "campusone_profiles_update_admin" ON public.campusone_profiles;
CREATE POLICY "campusone_profiles_update_admin"
  ON public.campusone_profiles FOR UPDATE
  TO authenticated
  USING (public.campusone_is_super_admin())
  WITH CHECK (public.campusone_is_super_admin());

DROP POLICY IF EXISTS "campusone_profiles_delete_admin" ON public.campusone_profiles;
CREATE POLICY "campusone_profiles_delete_admin"
  ON public.campusone_profiles FOR DELETE
  TO authenticated
  USING (public.campusone_is_super_admin());

-- Policies: campusone_subjects
DROP POLICY IF EXISTS "campusone_subjects_select_users" ON public.campusone_subjects;
CREATE POLICY "campusone_subjects_select_users"
  ON public.campusone_subjects FOR SELECT
  TO authenticated
  USING (public.campusone_is_user());

DROP POLICY IF EXISTS "campusone_subjects_insert_admin" ON public.campusone_subjects;
CREATE POLICY "campusone_subjects_insert_admin"
  ON public.campusone_subjects FOR INSERT
  TO authenticated
  WITH CHECK (public.campusone_is_super_admin());

DROP POLICY IF EXISTS "campusone_subjects_update_admin" ON public.campusone_subjects;
CREATE POLICY "campusone_subjects_update_admin"
  ON public.campusone_subjects FOR UPDATE
  TO authenticated
  USING (public.campusone_is_super_admin())
  WITH CHECK (public.campusone_is_super_admin());

DROP POLICY IF EXISTS "campusone_subjects_delete_admin" ON public.campusone_subjects;
CREATE POLICY "campusone_subjects_delete_admin"
  ON public.campusone_subjects FOR DELETE
  TO authenticated
  USING (public.campusone_is_super_admin());

-- Policies: campusone_notices
DROP POLICY IF EXISTS "campusone_notices_select_users" ON public.campusone_notices;
CREATE POLICY "campusone_notices_select_users"
  ON public.campusone_notices FOR SELECT
  TO authenticated
  USING (public.campusone_is_user());

DROP POLICY IF EXISTS "campusone_notices_insert_faculty_or_admin" ON public.campusone_notices;
CREATE POLICY "campusone_notices_insert_faculty_or_admin"
  ON public.campusone_notices FOR INSERT
  TO authenticated
  WITH CHECK (
    public.campusone_is_super_admin()
    OR (public.campusone_current_role() = 'faculty' AND published_by = auth.uid())
  );

DROP POLICY IF EXISTS "campusone_notices_update_owner_or_admin" ON public.campusone_notices;
CREATE POLICY "campusone_notices_update_owner_or_admin"
  ON public.campusone_notices FOR UPDATE
  TO authenticated
  USING (
    public.campusone_is_super_admin()
    OR (public.campusone_current_role() = 'faculty' AND published_by = auth.uid())
  )
  WITH CHECK (
    public.campusone_is_super_admin()
    OR (public.campusone_current_role() = 'faculty' AND published_by = auth.uid())
  );

DROP POLICY IF EXISTS "campusone_notices_delete_owner_or_admin" ON public.campusone_notices;
CREATE POLICY "campusone_notices_delete_owner_or_admin"
  ON public.campusone_notices FOR DELETE
  TO authenticated
  USING (
    public.campusone_is_super_admin()
    OR (public.campusone_current_role() = 'faculty' AND published_by = auth.uid())
  );

-- Policies: campusone_faculty_notes
DROP POLICY IF EXISTS "campusone_notes_select_users" ON public.campusone_faculty_notes;
CREATE POLICY "campusone_notes_select_users"
  ON public.campusone_faculty_notes FOR SELECT
  TO authenticated
  USING (public.campusone_is_user());

DROP POLICY IF EXISTS "campusone_notes_insert_faculty_or_admin" ON public.campusone_faculty_notes;
CREATE POLICY "campusone_notes_insert_faculty_or_admin"
  ON public.campusone_faculty_notes FOR INSERT
  TO authenticated
  WITH CHECK (
    public.campusone_is_super_admin()
    OR (public.campusone_current_role() = 'faculty' AND uploaded_by = auth.uid())
  );

DROP POLICY IF EXISTS "campusone_notes_update_owner_or_admin" ON public.campusone_faculty_notes;
CREATE POLICY "campusone_notes_update_owner_or_admin"
  ON public.campusone_faculty_notes FOR UPDATE
  TO authenticated
  USING (
    public.campusone_is_super_admin()
    OR (public.campusone_current_role() = 'faculty' AND uploaded_by = auth.uid())
  )
  WITH CHECK (
    public.campusone_is_super_admin()
    OR (public.campusone_current_role() = 'faculty' AND uploaded_by = auth.uid())
  );

DROP POLICY IF EXISTS "campusone_notes_delete_owner_or_admin" ON public.campusone_faculty_notes;
CREATE POLICY "campusone_notes_delete_owner_or_admin"
  ON public.campusone_faculty_notes FOR DELETE
  TO authenticated
  USING (
    public.campusone_is_super_admin()
    OR (public.campusone_current_role() = 'faculty' AND uploaded_by = auth.uid())
  );

-- Policies: campusone_question_papers
DROP POLICY IF EXISTS "campusone_papers_select_users" ON public.campusone_question_papers;
CREATE POLICY "campusone_papers_select_users"
  ON public.campusone_question_papers FOR SELECT
  TO authenticated
  USING (public.campusone_is_user());

DROP POLICY IF EXISTS "campusone_papers_insert_repo_or_super" ON public.campusone_question_papers;
CREATE POLICY "campusone_papers_insert_repo_or_super"
  ON public.campusone_question_papers FOR INSERT
  TO authenticated
  WITH CHECK (
    public.campusone_is_super_admin()
    OR (public.campusone_is_repo_admin_or_super() AND uploaded_by = auth.uid())
  );

DROP POLICY IF EXISTS "campusone_papers_update_repo_or_super" ON public.campusone_question_papers;
CREATE POLICY "campusone_papers_update_repo_or_super"
  ON public.campusone_question_papers FOR UPDATE
  TO authenticated
  USING (
    public.campusone_is_super_admin()
    OR (public.campusone_is_repo_admin_or_super() AND uploaded_by = auth.uid())
  )
  WITH CHECK (
    public.campusone_is_super_admin()
    OR (public.campusone_is_repo_admin_or_super() AND uploaded_by = auth.uid())
  );

DROP POLICY IF EXISTS "campusone_papers_delete_repo_or_super" ON public.campusone_question_papers;
CREATE POLICY "campusone_papers_delete_repo_or_super"
  ON public.campusone_question_papers FOR DELETE
  TO authenticated
  USING (
    public.campusone_is_super_admin()
    OR (public.campusone_is_repo_admin_or_super() AND uploaded_by = auth.uid())
  );

-- Enable Realtime on notices so newly published notices appear automatically
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.campusone_notices;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN OTHERS THEN NULL;
END $$;

-- Private Storage Buckets (PDFs up to 25 MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('campusone-faculty-notes', 'campusone-faculty-notes', false, 26214400, ARRAY['application/pdf']),
  ('campusone-question-papers', 'campusone-question-papers', false, 26214400, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies
DROP POLICY IF EXISTS "campusone_storage_select_users" ON storage.objects;
CREATE POLICY "campusone_storage_select_users"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id IN ('campusone-faculty-notes', 'campusone-question-papers')
    AND public.campusone_is_user()
  );

DROP POLICY IF EXISTS "campusone_storage_notes_insert" ON storage.objects;
CREATE POLICY "campusone_storage_notes_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'campusone-faculty-notes'
    AND public.campusone_is_faculty_or_admin()
  );

DROP POLICY IF EXISTS "campusone_storage_notes_delete" ON storage.objects;
CREATE POLICY "campusone_storage_notes_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'campusone-faculty-notes'
    AND (
      public.campusone_is_super_admin()
      OR (public.campusone_current_role() = 'faculty' AND owner = auth.uid())
    )
  );

DROP POLICY IF EXISTS "campusone_storage_papers_insert" ON storage.objects;
CREATE POLICY "campusone_storage_papers_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'campusone-question-papers'
    AND public.campusone_is_repo_admin_or_super()
  );

DROP POLICY IF EXISTS "campusone_storage_papers_delete" ON storage.objects;
CREATE POLICY "campusone_storage_papers_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'campusone-question-papers'
    AND (
      public.campusone_is_super_admin()
      OR (public.campusone_is_repo_admin_or_super() AND owner = auth.uid())
    )
  );
