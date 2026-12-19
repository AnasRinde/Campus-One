import { requireProfile } from "@/lib/auth";
import { canPostCommunity } from "@/lib/auth-helpers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PortalShell from "@/components/PortalShell";
import CommunityBoard from "@/components/CommunityBoard";
import type { CommunityFile, CommunityNotice } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const [{ data: notices }, { data: files }] = await Promise.all([
    supabase
      .from("campusone_community_notices")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("campusone_community_files")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <PortalShell profile={profile}>
      <CommunityBoard
        initialNotices={(notices ?? []) as CommunityNotice[]}
        initialFiles={(files ?? []) as CommunityFile[]}
        canPost={canPostCommunity(profile)}
        isSuperAdmin={profile.role === "super_admin"}
        profile={profile}
      />
    </PortalShell>
  );
}
