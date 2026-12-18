import Link from "next/link";
import {
  FileText,
  Bell,
  BookOpen,
  FileSpreadsheet,
  Users,
  Calculator,
  ArrowRight,
  Upload,
  Megaphone,
  ShieldCheck,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PortalShell from "@/components/PortalShell";
import { formatDate } from "@/lib/format";
import type { FacultyNoteItem, NoticeItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function FacultyDashboardPage() {
  const profile = await requireRole(["faculty"]);
  const supabase = await createServerSupabaseClient();

  const [
    { data: myNotes, count: myNotesCount },
    { data: myNotices, count: myNoticesCount },
    { count: totalNotesCount },
    { count: totalNoticesCount },
  ] = await Promise.all([
    supabase
      .from("campusone_faculty_notes")
      .select("*, subject:campusone_subjects(id, code, name, short_code)", {
        count: "exact",
      })
      .eq("uploaded_by", profile.id)
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("campusone_notices")
      .select("*", { count: "exact" })
      .eq("published_by", profile.id)
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("campusone_faculty_notes")
      .select("*", { count: "exact", head: true }),
    supabase
      .from("campusone_notices")
      .select("*", { count: "exact", head: true }),
  ]);

  return (
    <PortalShell profile={profile}>
      <div className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1e3a8a]">
                Faculty Workspace · DBATU SY IT
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                Welcome, {profile.full_name}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Upload PDF notes for students, publish official notices, and manage your resources.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/faculty-notes"
                className="inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-4 py-2 text-sm font-medium text-white hover:bg-[#172e6e]"
              >
                <Upload className="h-4 w-4" />
                <span>Upload Notes</span>
              </Link>
              <Link
                href="/notices"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Megaphone className="h-4 w-4" />
                <span>Publish Notice</span>
              </Link>
            </div>
          </div>
          {profile.is_repo_admin && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
              <ShieldCheck className="h-4 w-4" />
              <span>
                You also hold Repository Admin permission to upload and manage Question Papers.
              </span>
            </div>
          )}
        </section>

        {/* Stats Row */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Your Uploaded Notes</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {myNotesCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Out of {totalNotesCount ?? 0} total faculty notes
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Your Published Notices</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {myNoticesCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Out of {totalNoticesCount ?? 0} total notices
            </p>
          </div>
          <Link
            href="/repository"
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs hover:border-blue-300"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">Academic Repository</p>
              <BookOpen className="h-4 w-4 text-[#1e3a8a]" />
            </div>
            <p className="mt-2 text-base font-semibold text-slate-900">SY IT Subjects</p>
            <p className="mt-1 text-xs text-[#1e3a8a]">View 9 subjects &rarr;</p>
          </Link>
          <Link
            href={profile.is_repo_admin ? "/question-papers" : "/directory"}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs hover:border-blue-300"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">
                {profile.is_repo_admin ? "Question Papers" : "Student Directory"}
              </p>
              {profile.is_repo_admin ? (
                <FileSpreadsheet className="h-4 w-4 text-[#1e3a8a]" />
              ) : (
                <Users className="h-4 w-4 text-[#1e3a8a]" />
              )}
            </div>
            <p className="mt-2 text-base font-semibold text-slate-900">
              {profile.is_repo_admin ? "Manage Exam Papers" : "SY IT Students"}
            </p>
            <p className="mt-1 text-xs text-[#1e3a8a]">Open section &rarr;</p>
          </Link>
        </section>

        {/* Recent Uploads & Notices */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#1e3a8a]" />
                <h2 className="text-base font-semibold text-slate-900">
                  Your Recent Notes
                </h2>
              </div>
              <Link
                href="/faculty-notes"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1e3a8a] hover:underline"
              >
                <span>Manage all</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {myNotes && myNotes.length > 0 ? (
                (myNotes as FacultyNoteItem[]).map((note) => (
                  <div
                    key={note.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {note.title}
                      </p>
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#1e3a8a]">
                        {note.subject?.short_code || "Subject"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {note.file_name} · Uploaded {formatDate(note.created_at)}
                    </p>
                  </div>
                ))
              ) : (
                <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
                  You have not uploaded any notes yet.
                </p>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#1e3a8a]" />
                <h2 className="text-base font-semibold text-slate-900">
                  Your Recent Notices
                </h2>
              </div>
              <Link
                href="/notices"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1e3a8a] hover:underline"
              >
                <span>Manage all</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {myNotices && myNotices.length > 0 ? (
                (myNotices as NoticeItem[]).map((notice) => (
                  <div
                    key={notice.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {notice.title}
                      </p>
                      <span className="text-xs text-slate-500">
                        {formatDate(notice.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {notice.description}
                    </p>
                  </div>
                ))
              ) : (
                <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
                  You have not published any notices yet.
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Quick Links */}
        <section className="flex flex-wrap gap-3">
          <Link
            href="/mini-tools"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Calculator className="h-4 w-4 text-[#1e3a8a]" />
            <span>Open SGPA & Attendance Tools</span>
          </Link>
          <Link
            href="/directory"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Users className="h-4 w-4 text-[#1e3a8a]" />
            <span>View Student Directory</span>
          </Link>
        </section>
      </div>
    </PortalShell>
  );
}
