import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "./supabase/server";
import { getSupabasePublicConfig } from "./supabase/config";
import {
  getRoleHomePath,
  getRoleLabel,
  canManageQuestionPapers,
  canManageFacultyNotes,
} from "./auth-helpers";
import type { CampusOneProfile, UserRole } from "./types";

export {
  getRoleHomePath,
  getRoleLabel,
  canManageQuestionPapers,
  canManageFacultyNotes,
};

export async function getCurrentProfile(): Promise<CampusOneProfile | null> {
  const { isConfigured } = getSupabasePublicConfig();
  if (!isConfigured) {
    return null;
  }

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("campusone_profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return null;
    }

    return profile as CampusOneProfile;
  } catch {
    return null;
  }
}

export async function requireProfile(): Promise<CampusOneProfile> {
  const { isConfigured } = getSupabasePublicConfig();
  if (!isConfigured) {
    redirect("/login?setup=missing");
  }

  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }
  return profile;
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<CampusOneProfile> {
  const profile = await requireProfile();
  if (!allowedRoles.includes(profile.role)) {
    redirect(getRoleHomePath(profile.role));
  }
  return profile;
}
