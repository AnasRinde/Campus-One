import { redirect } from "next/navigation";
import { Building2 } from "lucide-react";
import { getCurrentProfile, getRoleHomePath } from "@/lib/auth";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import LoginForm from "@/components/LoginForm";
import type { UserRole } from "@/lib/types";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (profile) {
    redirect(getRoleHomePath(profile.role));
  }

  const params = await searchParams;
  const { isConfigured } = getSupabasePublicConfig();

  const initialRole: UserRole =
    params.role === "faculty" || params.role === "super_admin"
      ? params.role
      : "student";

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#f6f7f9] px-4 py-10">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-xs">
            <Building2 className="h-6 w-6 text-[#1e3a8a]" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            CampusOne
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Dr. Babasaheb Ambedkar Technological University (DBATU)
          </p>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            Department of Information Technology · Second Year Academic Portal
          </p>
        </div>

        <LoginForm
          isSupabaseConfigured={isConfigured}
          initialRole={initialRole}
        />
      </div>

      <footer className="mt-10 text-center text-xs text-slate-500">
        CampusOne · DBATU Second-Year IT · Maharashtra
      </footer>
    </div>
  );
}
