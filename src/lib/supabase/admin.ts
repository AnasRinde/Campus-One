import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "./config";

export function createAdminSupabaseClient() {
  if (typeof window !== "undefined") {
    throw new Error("Admin Supabase client must never be used in browser code.");
  }

  const { url, isConfigured } = getSupabasePublicConfig();
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    "";

  if (
    !isConfigured ||
    !serviceRoleKey ||
    serviceRoleKey.includes("YOUR_SUPABASE_SERVICE_ROLE_KEY")
  ) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or server-only SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
