import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PortalShell from "@/components/PortalShell";
import NoticesBoard from "@/components/NoticesBoard";
import type { NoticeItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function NoticesPage() {
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const { data: notices } = await supabase
    .from("campusone_notices")
    .select("*")
    .order("is_important", { ascending: false })
    .order("created_at", { ascending: false });

  return (
    <PortalShell profile={profile}>
      <NoticesBoard
        initialNotices={(notices ?? []) as NoticeItem[]}
        profile={profile}
      />
    </PortalShell>
  );
}
