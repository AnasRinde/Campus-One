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
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1e3a8a]">
            Super Admin Control Center · CampusOne
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Welcome, {profile.full_name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Full administrative control over users, subjects, notices, faculty notes, and question papers.
          </p>
        </section>

        {/* Quick Control Links */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Link
            href="/notices"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-blue-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Notices</span>
              <Bell className="h-4 w-4 text-[#1e3a8a]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {noticesCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#1e3a8a]">Manage notices &rarr;</p>
          </Link>

          <Link
            href="/faculty-notes"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-blue-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Faculty Notes</span>
              <FileText className="h-4 w-4 text-[#1e3a8a]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {notesCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#1e3a8a]">Manage notes &rarr;</p>
          </Link>

          <Link
            href="/question-papers"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-blue-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Question Papers</span>
              <FileSpreadsheet className="h-4 w-4 text-[#1e3a8a]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {papersCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#1e3a8a]">Manage papers &rarr;</p>
          </Link>

          <Link
            href="/repository"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-blue-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Repository</span>
              <BookOpen className="h-4 w-4 text-[#1e3a8a]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {subjectsList.length}
            </p>
            <p className="mt-1 text-xs text-[#1e3a8a]">View subjects &rarr;</p>
          </Link>

          <Link
            href="/directory"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-blue-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Accounts</span>
              <Users className="h-4 w-4 text-[#1e3a8a]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {usersList.length}
            </p>
            <p className="mt-1 text-xs text-[#1e3a8a]">Student directory &rarr;</p>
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
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Calculator className="h-4 w-4 text-[#1e3a8a]" />
            <span>Open Mini Tools</span>
          </Link>
        </div>
      </div>
    </PortalShell>
  );
}
