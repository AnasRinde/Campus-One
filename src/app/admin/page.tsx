import Link from "next/link";
import {
  Bell,
  FileText,
  FileSpreadsheet,
  BookOpen,
  Users,
  Calculator,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import PortalShell from "@/components/PortalShell";
import AdminUsersPanel from "@/components/AdminUsersPanel";
import AdminSubjectsPanel from "@/components/AdminSubjectsPanel";
import type { CampusOneProfile, SubjectItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SuperAdminDashboardPage() {
  const profile = await requireRole(["super_admin"]);
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();

  const [
    { data: allUsers },
    { data: subjects },
    { count: noticesCount },
    { count: notesCount },
    { count: papersCount },
  ] = await Promise.all([
    admin
      .from("campusone_profiles")
      .select("*")
      .order("role", { ascending: true })
      .order("full_name", { ascending: true }),
    supabase
      .from("campusone_subjects")
      .select("*")
      .order("display_order", { ascending: true }),
    supabase.from("campusone_notices").select("*", { count: "exact", head: true }),
    supabase
      .from("campusone_faculty_notes")
      .select("*", { count: "exact", head: true }),
    supabase
      .from("campusone_question_papers")
      .select("*", { count: "exact", head: true }),
  ]);

  const usersList = (allUsers ?? []) as CampusOneProfile[];
  const subjectsList = (subjects ?? []) as SubjectItem[];

  return (
    <PortalShell profile={profile}>
      <div className="space-y-6">
        <section className="card-surface hero-banner rounded-2xl p-6 shadow-xs sm:p-8">
          <p className="relative z-10 text-xs font-bold uppercase tracking-wider text-indigo-700">
            Super Admin Control Center · CampusOne
          </p>
          <h1 className="relative z-10 mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Welcome, <span className="text-gradient">{profile.full_name}</span>
          </h1>
          <p className="relative z-10 mt-1 text-sm text-slate-600">
            Full administrative control over users, subjects, notices, faculty notes, and question papers.
          </p>
        </section>

        {/* Quick Control Links */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Link
            href="/notices"
            style={{ "--i": 1 } as React.CSSProperties}
            className="group card-surface card-hover accent-rose rounded-2xl p-4 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Notices</span>
              <span className="icon-tile h-8 w-8 rounded-lg">
                <Bell className="h-4 w-4" />
              </span>
            </div>
            <p className="text-gradient mt-2 text-3xl font-extrabold">
              {noticesCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-indigo-700">Manage notices &rarr;</p>
          </Link>

          <Link
            href="/faculty-notes"
            style={{ "--i": 2 } as React.CSSProperties}
            className="group card-surface card-hover accent-violet rounded-2xl p-4 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Faculty Notes</span>
              <span className="icon-tile h-8 w-8 rounded-lg">
                <FileText className="h-4 w-4" />
              </span>
            </div>
            <p className="text-gradient mt-2 text-3xl font-extrabold">
              {notesCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-indigo-700">Manage notes &rarr;</p>
          </Link>

          <Link
            href="/question-papers"
            style={{ "--i": 3 } as React.CSSProperties}
            className="group card-surface card-hover accent-amber rounded-2xl p-4 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Question Papers</span>
              <span className="icon-tile h-8 w-8 rounded-lg">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
            </div>
            <p className="text-gradient mt-2 text-3xl font-extrabold">
              {papersCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-indigo-700">Manage papers &rarr;</p>
          </Link>

          <Link
            href="/repository"
            style={{ "--i": 4 } as React.CSSProperties}
            className="group card-surface card-hover accent-sky rounded-2xl p-4 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Repository</span>
              <span className="icon-tile h-8 w-8 rounded-lg">
                <BookOpen className="h-4 w-4" />
              </span>
            </div>
            <p className="text-gradient mt-2 text-3xl font-extrabold">
              {subjectsList.length}
            </p>
            <p className="mt-1 text-xs text-indigo-700">View subjects &rarr;</p>
          </Link>

          <Link
            href="/directory"
            style={{ "--i": 5 } as React.CSSProperties}
            className="group card-surface card-hover accent-indigo rounded-2xl p-4 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Accounts</span>
              <span className="icon-tile h-8 w-8 rounded-lg">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="text-gradient mt-2 text-3xl font-extrabold">
              {usersList.length}
            </p>
            <p className="mt-1 text-xs text-indigo-700">Student directory &rarr;</p>
          </Link>
        </section>

        <AdminUsersPanel
          initialUsers={usersList}
          currentAdminId={profile.id}
        />

        <AdminSubjectsPanel initialSubjects={subjectsList} />

        <div className="flex justify-end">
          <Link
            href="/mini-tools"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 btn-secondary"
          >
            <Calculator className="h-4 w-4 text-indigo-700" />
            <span>Open Mini Tools</span>
          </Link>
        </div>
      </div>
    </PortalShell>
  );
}
