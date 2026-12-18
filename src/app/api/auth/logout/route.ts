import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export async function POST() {
  const { isConfigured } = getSupabasePublicConfig();
  if (isConfigured) {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut({ scope: "local" });
  }
  return NextResponse.json({ ok: true });
}
