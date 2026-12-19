import { requireProfile } from "@/lib/auth";
import { canManageRepository } from "@/lib/auth-helpers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PortalShell from "@/components/PortalShell";
import RepositoryHome from "@/components/RepositoryHome";
import type { SubjectItem, SubjectStats } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AcademicRepositoryPage() {
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const [{ data: subjects }, { data: stats }] = await Promise.all([
    supabase
      .from("campusone_subjects")
      .select("*")
      .order("display_order", { ascending: true }),
    supabase.rpc("campusone_repo_subject_stats"),
  ]);

  return (
    <PortalShell profile={profile}>
      <RepositoryHome
        initialSubjects={(subjects ?? []) as SubjectItem[]}
        initialStats={(stats ?? []) as SubjectStats[]}
        canManage={canManageRepository(profile)}
      />
    </PortalShell>
  );
}
