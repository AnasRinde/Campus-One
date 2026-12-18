import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PortalShell from "@/components/PortalShell";
import StudentDirectoryClient from "@/components/StudentDirectoryClient";
import type { StudentDirectoryEntry } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function StudentDirectoryPage() {
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const { data: students } = await supabase.rpc(
    "campusone_list_student_directory"
  );

  return (
    <PortalShell profile={profile}>
      <StudentDirectoryClient
        students={(students ?? []) as StudentDirectoryEntry[]}
      />
    </PortalShell>
  );
}
