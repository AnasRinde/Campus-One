import { redirect } from "next/navigation";
import { Building2, Bell, FileText, FileSpreadsheet, Calculator } from "lucide-react";
import { getCurrentProfile, getRoleHomePath } from "@/lib/auth";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import LoginForm from "@/components/LoginForm";
import type { UserRole } from "@/lib/types";

const HIGHLIGHTS = [
  { label: "Notices", icon: Bell, accent: "accent-rose" },
  { label: "Faculty Notes", icon: FileText, accent: "accent-indigo" },
  { label: "Question Papers", icon: FileSpreadsheet, accent: "accent-amber" },
  { label: "Mini Tools", icon: Calculator, accent: "accent-emerald" },
];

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
    <div className="flex min-h-screen flex-col justify-between px-4 py-10">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center">
        <div className="mb-8 text-center">
          <div className="animate-float mx-auto mb-5 w-fit">
            <div className="brand-tile brand-pulse animate-pop-in flex h-16 w-16 items-center justify-center rounded-2xl">
              <Building2 className="h-8 w-8" />
            </div>
          </div>
          <h1
            className="reveal text-4xl font-extrabold tracking-tight sm:text-5xl"
            style={{ "--i": 1 } as React.CSSProperties}
          >
            <span className="text-gradient">CampusOne</span>
          </h1>
          <p
            className="reveal mt-2.5 text-sm font-medium text-slate-700 sm:text-base"
            style={{ "--i": 2 } as React.CSSProperties}
          >
            Dr. Babasaheb Ambedkar Technological University (DBATU)
          </p>
          <p
            className="reveal mt-1 text-xs font-medium text-slate-500 sm:text-sm"
            style={{ "--i": 3 } as React.CSSProperties}
          >
            Department of Information Technology · Second Year Academic Portal
          </p>

          <ul
            className="mt-5 flex flex-wrap items-center justify-center gap-2"
            aria-label="What you can access"
          >
            {HIGHLIGHTS.map((h, idx) => {
              const Icon = h.icon;
              return (
                <li
                  key={h.label}
                  className={`reveal ${h.accent} chip-accent inline-flex items-center gap-1.5 rounded-full border border-white/70 px-3 py-1 text-xs font-semibold shadow-xs`}
                  style={{ "--i": 4 + idx } as React.CSSProperties}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {h.label}
                </li>
              );
            })}
          </ul>
        </div>

        <LoginForm
          isSupabaseConfigured={isConfigured}
          initialRole={initialRole}
        />
      </div>

      <footer className="mt-10 text-center text-xs font-medium text-slate-500">
        CampusOne · DBATU Second-Year IT · Maharashtra
      </footer>
    </div>
  );
}
