import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PortalShell from "@/components/PortalShell";
import MiniToolsClient from "@/components/MiniToolsClient";
import type { SubjectItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function MiniToolsPage() {
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const { data: subjects } = await supabase
    .from("campusone_subjects")
    .select("*")
    .order("display_order", { ascending: true });

  return (
    <PortalShell profile={profile}>
      <MiniToolsClient subjects={(subjects ?? []) as SubjectItem[]} />
    </PortalShell>
  );
}
