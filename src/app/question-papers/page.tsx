import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PortalShell from "@/components/PortalShell";
import QuestionPapersBoard from "@/components/QuestionPapersBoard";
import type { QuestionPaperItem, SubjectItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function QuestionPapersPage() {
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const [{ data: papers }, { data: subjects }] = await Promise.all([
    supabase
      .from("campusone_question_papers")
      .select("*, subject:campusone_subjects(id, code, name, short_code)")
      .order("exam_year", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("campusone_subjects")
      .select("*")
      .order("display_order", { ascending: true }),
  ]);

  return (
    <PortalShell profile={profile}>
      <QuestionPapersBoard
        initialPapers={(papers ?? []) as QuestionPaperItem[]}
        subjects={(subjects ?? []) as SubjectItem[]}
        profile={profile}
      />
    </PortalShell>
  );
}
