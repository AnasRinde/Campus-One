import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import type { UserRole } from "@/lib/types";

const VALID_ROLES: UserRole[] = ["student", "faculty", "super_admin"];

async function verifySuperAdmin() {
  if (!getSupabasePublicConfig().isConfigured) {
    return {
      error: NextResponse.json(
        { error: "Supabase is not configured." },
        { status: 503 }
      ),
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const { data: profile } = await supabase
    .from("campusone_profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "super_admin") {
    return {
      error: NextResponse.json(
        { error: "Forbidden: Super Admin access required." },
        { status: 403 }
      ),
    };
  }

  return { userId: user.id };
}

export async function GET() {
  const auth = await verifySuperAdmin();
  if ("error" in auth && auth.error) return auth.error;

  try {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("campusone_profiles")
      .select("*")
      .order("role", { ascending: true })
      .order("full_name", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ users: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await verifySuperAdmin();
  if ("error" in auth && auth.error) return auth.error;

  let body: {
    email?: string;
    password?: string;
    full_name?: string;
    role?: UserRole;
    is_repo_admin?: boolean;
    can_post_community?: boolean;
    roll_number?: string | null;
    department?: string;
    academic_year?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase() || "";
  const password = body.password || "";
  const fullName = body.full_name?.trim() || "";
  const role = body.role || "student";

  if (!email || !fullName || !password) {
    return NextResponse.json(
      { error: "Full name, email, and initial password are required." },
      { status: 400 }
    );
  }

  if (password.length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400 }
    );
  }

  if (!VALID_ROLES.includes(role)) {
    return NextResponse.json({ error: "Invalid user role." }, { status: 400 });
  }

  try {
    const admin = createAdminSupabaseClient();

    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          app: "campusone",
        },
      });

    if (createError || !created.user) {
      return NextResponse.json(
        { error: createError?.message || "Could not create auth user." },
        { status: 400 }
      );
    }

    const { data: profile, error: profileError } = await admin
      .from("campusone_profiles")
      .insert({
        id: created.user.id,
        email,
        full_name: fullName,
        role,
        is_repo_admin: role === "super_admin" ? true : Boolean(body.is_repo_admin),
        can_post_community: role === "student" ? Boolean(body.can_post_community) : false,
        roll_number: body.roll_number?.trim() || null,
        department: body.department?.trim() || "Information Technology",
        academic_year:
          body.academic_year?.trim() ||
          (role === "student" ? "Second Year (SY)" : role === "faculty" ? "Faculty" : "Administration"),
      })
      .select("*")
      .single();

    if (profileError) {
      await admin.auth.admin.deleteUser(created.user.id);
      return NextResponse.json({ error: profileError.message }, { status: 400 });
    }

    return NextResponse.json({ user: profile }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create user." },
      { status: 500 }
    );
  }
}
