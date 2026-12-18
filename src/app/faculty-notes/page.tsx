import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PortalShell from "@/components/PortalShell";
import FacultyNotesBoard from "@/components/FacultyNotesBoard";
import type { FacultyNoteItem, SubjectItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function FacultyNotesPage() {
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const [{ data: notes }, { data: subjects }] = await Promise.all([
    supabase
      .from("campusone_faculty_notes")
      .select("*, subject:campusone_subjects(id, code, name, short_code)")
      .order("created_at", { ascending: false }),
    supabase
      .from("campusone_subjects")
      .select("*")
      .order("display_order", { ascending: true }),
  ]);

  return (
    <PortalShell profile={profile}>
      <FacultyNotesBoard
        initialNotes={(notes ?? []) as FacultyNoteItem[]}
        subjects={(subjects ?? []) as SubjectItem[]}
        profile={profile}
      />
    </PortalShell>
  );
}
