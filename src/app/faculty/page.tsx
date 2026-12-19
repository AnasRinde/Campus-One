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
        <section className="card-surface hero-banner rounded-2xl p-6 shadow-xs sm:p-8">
          <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                Faculty Workspace · DBATU SY IT
              </p>
              <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Welcome, <span className="text-gradient">{profile.full_name}</span>
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Upload PDF notes for students, publish official notices, and manage your resources.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/faculty-notes"
                className="inline-flex items-center gap-2 rounded-xl btn-primary px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Upload className="h-4 w-4" />
                <span>Upload Notes</span>
              </Link>
              <Link
                href="/notices"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 btn-secondary"
              >
                <Megaphone className="h-4 w-4" />
                <span>Publish Notice</span>
              </Link>
            </div>
          </div>
          {profile.is_repo_admin && (
            <div className="animate-pop-in relative z-10 mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              <ShieldCheck className="h-4 w-4" />
              <span>
                You also hold Repository Admin permission to upload and manage Question Papers.
              </span>
            </div>
          )}
        </section>

        {/* Stats Row */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card-surface card-hover accent-indigo rounded-2xl p-5 shadow-xs" style={{ "--i": 1 } as React.CSSProperties}>
            <p className="text-xs font-semibold text-slate-500">Your Uploaded Notes</p>
            <p className="text-gradient mt-2 text-3xl font-extrabold">
              {myNotesCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Out of {totalNotesCount ?? 0} total faculty notes
            </p>
          </div>
          <div className="card-surface card-hover accent-rose rounded-2xl p-5 shadow-xs" style={{ "--i": 2 } as React.CSSProperties}>
            <p className="text-xs font-semibold text-slate-500">Your Published Notices</p>
            <p className="text-gradient mt-2 text-3xl font-extrabold">
              {myNoticesCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Out of {totalNoticesCount ?? 0} total notices
            </p>
          </div>
          <Link
            href="/repository"
            style={{ "--i": 3 } as React.CSSProperties}
            className="group card-surface card-hover accent-sky rounded-2xl p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">Academic Repository</p>
              <span className="icon-tile h-8 w-8 rounded-lg">
                <BookOpen className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-base font-bold text-slate-900">SY IT Subjects</p>
            <p className="mt-1 text-xs text-indigo-700">View 9 subjects &rarr;</p>
          </Link>
          <Link
            href={profile.is_repo_admin ? "/question-papers" : "/directory"}
            style={{ "--i": 4 } as React.CSSProperties}
            className="group card-surface card-hover accent-amber rounded-2xl p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">
                {profile.is_repo_admin ? "Question Papers" : "Student Directory"}
              </p>
              <span className="icon-tile h-8 w-8 rounded-lg">
                {profile.is_repo_admin ? (
                  <FileSpreadsheet className="h-4 w-4" />
                ) : (
                  <Users className="h-4 w-4" />
                )}
              </span>
            </div>
            <p className="mt-2 text-base font-bold text-slate-900">
              {profile.is_repo_admin ? "Manage Exam Papers" : "SY IT Students"}
            </p>
            <p className="mt-1 text-xs text-indigo-700">Open section &rarr;</p>
          </Link>
        </section>

        {/* Recent Uploads & Notices */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card-surface rounded-2xl p-6 shadow-xs" style={{ "--i": 5 } as React.CSSProperties}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="icon-tile accent-violet h-7 w-7 rounded-lg"><FileText className="h-4 w-4" /></span>
                <h2 className="text-base font-semibold text-slate-900">
                  Your Recent Notes
                </h2>
              </div>
              <Link
                href="/faculty-notes"
                className="group inline-flex items-center gap-1 text-xs font-bold text-indigo-700 transition-colors hover:text-fuchsia-600"
              >
                <span>Manage all</span>
                <ArrowRight className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {myNotes && myNotes.length > 0 ? (
                (myNotes as FacultyNoteItem[]).map((note, idx) => (
                  <div
                    key={note.id}
                    style={{ "--i": idx + 6 } as React.CSSProperties}
                    className="reveal rounded-xl border border-violet-100 bg-gradient-to-r from-violet-50/60 to-white p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-violet-200/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {note.title}
                      </p>
                      <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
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

          <section className="card-surface rounded-2xl p-6 shadow-xs" style={{ "--i": 6 } as React.CSSProperties}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="icon-tile accent-rose h-7 w-7 rounded-lg"><Bell className="h-4 w-4" /></span>
                <h2 className="text-base font-semibold text-slate-900">
                  Your Recent Notices
                </h2>
              </div>
              <Link
                href="/notices"
                className="group inline-flex items-center gap-1 text-xs font-bold text-indigo-700 transition-colors hover:text-fuchsia-600"
              >
                <span>Manage all</span>
                <ArrowRight className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {myNotices && myNotices.length > 0 ? (
                (myNotices as NoticeItem[]).map((notice, idx) => (
                  <div
                    key={notice.id}
                    style={{ "--i": idx + 6 } as React.CSSProperties}
                    className="reveal rounded-xl border border-rose-100 bg-gradient-to-r from-rose-50/60 to-white p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-rose-200/50"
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
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 btn-secondary"
          >
            <Calculator className="h-4 w-4 text-indigo-700" />
            <span>Open SGPA & Attendance Tools</span>
          </Link>
          <Link
            href="/directory"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 btn-secondary"
          >
            <Users className="h-4 w-4 text-indigo-700" />
            <span>View Student Directory</span>
          </Link>
        </section>
      </div>
    </PortalShell>
  );
}
