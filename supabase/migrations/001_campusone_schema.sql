-- CampusOne Schema Migration (Non-Destructive & Idempotent)
-- All CampusOne tables are prefixed with campusone_ to avoid colliding with existing project tables.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. User Profiles & Roles (linked to auth.users without altering existing auth users)
CREATE TABLE IF NOT EXISTS public.campusone_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('student', 'faculty', 'super_admin')),
  is_repo_admin boolean NOT NULL DEFAULT false,
  roll_number text,
  department text NOT NULL DEFAULT 'Information Technology',
  academic_year text NOT NULL DEFAULT 'Second Year (SY)',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Second-Year IT Subjects (Editable by Super Admin)
CREATE TABLE IF NOT EXISTS public.campusone_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  short_code text NOT NULL,
  semester_label text NOT NULL DEFAULT 'Second Year IT',
  default_credits numeric(3,1),
  is_coming_soon boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Notices & Announcements
CREATE TABLE IF NOT EXISTS public.campusone_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  is_important boolean NOT NULL DEFAULT false,
  published_by uuid NOT NULL REFERENCES public.campusone_profiles(id) ON DELETE CASCADE,
  publisher_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Faculty Notes (Separate from Academic Repository)
CREATE TABLE IF NOT EXISTS public.campusone_faculty_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subject_id uuid NOT NULL REFERENCES public.campusone_subjects(id) ON DELETE RESTRICT,
  description text,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint,
  uploaded_by uuid NOT NULL REFERENCES public.campusone_profiles(id) ON DELETE CASCADE,
  uploader_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Question Paper Repository (Separate from Notes & Academic Repository)
CREATE TABLE IF NOT EXISTS public.campusone_question_papers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subject_id uuid NOT NULL REFERENCES public.campusone_subjects(id) ON DELETE RESTRICT,
  exam_year integer NOT NULL CHECK (exam_year >= 2000 AND exam_year <= 2100),
  exam_session text,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint,
  uploaded_by uuid NOT NULL REFERENCES public.campusone_profiles(id) ON DELETE CASCADE,
  uploader_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_campusone_profiles_role ON public.campusone_profiles(role);
CREATE INDEX IF NOT EXISTS idx_campusone_notices_created ON public.campusone_notices(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campusone_notes_subject ON public.campusone_faculty_notes(subject_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campusone_papers_subject_year ON public.campusone_question_papers(subject_id, exam_year DESC);

-- Seed exact 9 DBATU Second-Year IT subjects requested (without inventing credits)
INSERT INTO public.campusone_subjects (code, name, short_code, semester_label, is_coming_soon, display_order)
VALUES
  ('DSA', 'Data Structures and Algorithms', 'DSA', 'Second Year IT', true, 1),
  ('OS', 'Operating Systems', 'OS', 'Second Year IT', true, 2),
  ('COA', 'Computer Organization and Architecture', 'COA', 'Second Year IT', true, 3),
  ('EDC', 'Electronic Devices and Circuits', 'EDC', 'Second Year IT', true, 4),
  ('M3', 'Mathematics III', 'M3', 'Second Year IT', true, 5),
  ('S&S', 'Signals and Systems', 'S&S', 'Second Year IT', true, 6),
  ('OE', 'Open Elective', 'OE', 'Second Year IT', true, 7),
  ('MDM', 'Multidisciplinary Minor', 'MDM', 'Second Year IT', true, 8),
  ('UHV-II', 'Universal Human Values II', 'UHV-II', 'Second Year IT', true, 9)
ON CONFLICT (code) DO NOTHING;

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.campusone_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_campusone_profiles_updated_at ON public.campusone_profiles;
CREATE TRIGGER trg_campusone_profiles_updated_at
  BEFORE UPDATE ON public.campusone_profiles
  FOR EACH ROW EXECUTE FUNCTION public.campusone_set_updated_at();

DROP TRIGGER IF EXISTS trg_campusone_subjects_updated_at ON public.campusone_subjects;
CREATE TRIGGER trg_campusone_subjects_updated_at
  BEFORE UPDATE ON public.campusone_subjects
  FOR EACH ROW EXECUTE FUNCTION public.campusone_set_updated_at();

DROP TRIGGER IF EXISTS trg_campusone_notices_updated_at ON public.campusone_notices;
CREATE TRIGGER trg_campusone_notices_updated_at
  BEFORE UPDATE ON public.campusone_notices
  FOR EACH ROW EXECUTE FUNCTION public.campusone_set_updated_at();
