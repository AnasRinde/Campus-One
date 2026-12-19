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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifySuperAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const { id } = await context.params;
  let body: {
    full_name?: string;
    role?: UserRole;
    is_repo_admin?: boolean;
    can_post_community?: boolean;
    roll_number?: string | null;
    department?: string;
    academic_year?: string;
    password?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (body.role && !VALID_ROLES.includes(body.role)) {
    return NextResponse.json({ error: "Invalid user role." }, { status: 400 });
  }

  if (id === auth.userId && body.role && body.role !== "super_admin") {
    return NextResponse.json(
      { error: "You cannot remove your own Super Admin role." },
      { status: 400 }
    );
  }

  try {
    const admin = createAdminSupabaseClient();

    if (body.password && body.password.trim().length > 0) {
      if (body.password.trim().length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      const { error: pwdErr } = await admin.auth.admin.updateUserById(id, {
        password: body.password.trim(),
      });
      if (pwdErr) {
        return NextResponse.json({ error: pwdErr.message }, { status: 400 });
      }
    }

    const updates: Record<string, unknown> = {};
    if (body.full_name !== undefined) updates.full_name = body.full_name.trim();
    if (body.role !== undefined) updates.role = body.role;
    if (body.is_repo_admin !== undefined) {
      updates.is_repo_admin =
        body.role === "super_admin" ? true : Boolean(body.is_repo_admin);
    }
    if (body.can_post_community !== undefined || body.role !== undefined) {
      // Only students carry the flag; faculty/admin lose it when their role changes.
      const targetRole = body.role;
      updates.can_post_community =
        targetRole !== undefined && targetRole !== "student"
          ? false
          : Boolean(body.can_post_community);
    }
    if (body.roll_number !== undefined) {
      updates.roll_number = body.roll_number?.trim() || null;
    }
    if (body.department !== undefined) updates.department = body.department.trim();
    if (body.academic_year !== undefined) {
      updates.academic_year = body.academic_year.trim();
    }

    const { data: updated, error: updateErr } = await admin
      .from("campusone_profiles")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }

    return NextResponse.json({ user: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update user." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifySuperAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const { id } = await context.params;

  if (id === auth.userId) {
    return NextResponse.json(
      { error: "You cannot delete your own active Super Admin account." },
      { status: 400 }
    );
  }

  try {
    const admin = createAdminSupabaseClient();

    const { error: profileErr } = await admin
      .from("campusone_profiles")
      .delete()
      .eq("id", id);

    if (profileErr) {
      return NextResponse.json({ error: profileErr.message }, { status: 400 });
    }

    const { error: authErr } = await admin.auth.admin.deleteUser(id);
    if (authErr) {
      return NextResponse.json({ error: authErr.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete user." },
      { status: 500 }
    );
  }
}
