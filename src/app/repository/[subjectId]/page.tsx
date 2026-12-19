import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { canManageRepository } from "@/lib/auth-helpers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PortalShell from "@/components/PortalShell";
import RepositoryBrowser from "@/components/RepositoryBrowser";
import type { RepoFile, RepoFolder, SubjectItem } from "@/lib/types";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SubjectRepositoryPage({
  params,
}: {
  params: Promise<{ subjectId: string }>;
}) {
  const { subjectId } = await params;
  if (!UUID_RE.test(subjectId)) notFound();

  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const { data: subject } = await supabase
    .from("campusone_subjects")
    .select("*")
    .eq("id", subjectId)
    .maybeSingle();
  if (!subject) notFound();

  const [{ data: folders }, { data: files }] = await Promise.all([
    supabase
      .from("campusone_repo_folders")
      .select("*")
      .eq("subject_id", subjectId)
      .order("name", { ascending: true }),
    supabase
      .from("campusone_repo_files")
      .select("*")
      .eq("subject_id", subjectId)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <PortalShell profile={profile}>
      <RepositoryBrowser
        subject={subject as SubjectItem}
        initialFolders={(folders ?? []) as RepoFolder[]}
        initialFiles={(files ?? []) as RepoFile[]}
        canManage={canManageRepository(profile)}
        profile={profile}
      />
    </PortalShell>
  );
}
