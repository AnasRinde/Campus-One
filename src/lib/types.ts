export type UserRole = "student" | "faculty" | "super_admin";

export interface CampusOneProfile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_repo_admin: boolean;
  roll_number: string | null;
  department: string;
  academic_year: string;
  created_at: string;
  updated_at: string;
}

export interface StudentDirectoryEntry {
  id: string;
  full_name: string;
  roll_number: string | null;
  department: string;
  academic_year: string;
  created_at: string;
}

export interface SubjectItem {
  id: string;
  code: string;
  name: string;
  short_code: string;
  semester_label: string;
  default_credits: number | null;
  is_coming_soon: boolean;
  display_order: number;
  created_at: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  description: string;
  is_important: boolean;
  published_by: string;
  publisher_name: string;
  created_at: string;
  updated_at: string;
}

export interface FacultyNoteItem {
  id: string;
  title: string;
  subject_id: string;
  description: string | null;
  file_path: string;
  file_name: string;
  file_size: number | null;
  uploaded_by: string;
  uploader_name: string;
  created_at: string;
  subject?: {
    id: string;
    code: string;
    name: string;
    short_code: string;
  } | null;
}

export interface QuestionPaperItem {
  id: string;
  title: string;
  subject_id: string;
  exam_year: number;
  exam_session: string | null;
  file_path: string;
  file_name: string;
  file_size: number | null;
  uploaded_by: string;
  uploader_name: string;
  created_at: string;
  subject?: {
    id: string;
    code: string;
    name: string;
    short_code: string;
  } | null;
}
