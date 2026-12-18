export function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";

  const isConfigured =
    Boolean(url) &&
    Boolean(anonKey) &&
    !url.includes("YOUR_PROJECT_REF") &&
    !anonKey.includes("YOUR_SUPABASE_ANON_KEY");

  return {
    url,
    anonKey,
    isConfigured,
  };
}
