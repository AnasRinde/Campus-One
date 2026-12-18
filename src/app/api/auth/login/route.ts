import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { getRoleHomePath, getRoleLabel } from "@/lib/auth";
import type { UserRole } from "@/lib/types";

const VALID_ROLES: UserRole[] = ["student", "faculty", "super_admin"];

export async function POST(request: Request) {
  const { isConfigured } = getSupabasePublicConfig();
  if (!isConfigured) {
    return NextResponse.json(
      { error: "Supabase is not configured. Add credentials to .env.local first." },
      { status: 503 }
    );
  }

  let body: { email?: string; password?: string; expectedRole?: UserRole };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email = body.email?.trim() || "";
  const password = body.password || "";
  const expectedRole = body.expectedRole;

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 }
    );
  }

  if (expectedRole && !VALID_ROLES.includes(expectedRole)) {
    return NextResponse.json({ error: "Invalid role selected." }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const { data: authData, error: authError } =
    await supabase.auth.signInWithPassword({
      email,
      password,
    });

  if (authError || !authData.user) {
    return NextResponse.json(
      { error: authError?.message || "Invalid email or password." },
      { status: 401 }
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from("campusone_profiles")
    .select("*")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (profileError || !profile) {
    await supabase.auth.signOut({ scope: "local" });
    return NextResponse.json(
      {
        error:
          "This account is not enrolled in CampusOne. Please contact the Super Admin.",
      },
      { status: 403 }
    );
  }

  if (expectedRole && profile.role !== expectedRole) {
    await supabase.auth.signOut({ scope: "local" });
    return NextResponse.json(
      {
        error: `This account belongs to the ${getRoleLabel(
          profile.role
        )} role. Please use the ${getRoleLabel(profile.role)} login tab.`,
      },
      { status: 403 }
    );
  }

  return NextResponse.json({
    redirectTo: getRoleHomePath(profile.role),
    profile: {
      id: profile.id,
      full_name: profile.full_name,
      role: profile.role,
      is_repo_admin: profile.is_repo_admin,
    },
  });
}
