import Link from "next/link";
import {
  Bell,
  FileText,
  BookOpen,
  FileSpreadsheet,
  Calculator,
  Users,
  ArrowRight,
  Pin,
  ShieldCheck,
  MessagesSquare,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PortalShell from "@/components/PortalShell";
import { formatDate } from "@/lib/format";
import type { NoticeItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const profile = await requireRole(["student"]);
  const supabase = await createServerSupabaseClient();

  const [
    { data: recentNotices },
    { count: noticesCount },
    { count: notesCount },
    { count: subjectsCount },
    { count: papersCount },
    { data: students },
  ] = await Promise.all([
    supabase
      .from("campusone_notices")
      .select("*")
      .order("is_important", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(3),
    supabase.from("campusone_notices").select("*", { count: "exact", head: true }),
    supabase
      .from("campusone_faculty_notes")
      .select("*", { count: "exact", head: true }),
    supabase
      .from("campusone_subjects")
      .select("*", { count: "exact", head: true }),
    supabase
      .from("campusone_question_papers")
      .select("*", { count: "exact", head: true }),
    supabase.rpc("campusone_list_student_directory"),
  ]);

  const studentCount = Array.isArray(students) ? students.length : 0;

  const dashboardCards = [
    {
      title: "Notices & Announcements",
      accent: "accent-rose",
      description: "Important circulars, class updates, and faculty announcements.",
      href: "/notices",
      stat: `${noticesCount ?? 0} published`,
      icon: Bell,
    },
    {
      title: "Faculty Notes",
      accent: "accent-violet",
      description: "PDF lecture notes uploaded directly by your IT faculty.",
      href: "/faculty-notes",
      stat: `${notesCount ?? 0} documents`,
      icon: FileText,
    },
    {
      title: "Academic Repository",
      accent: "accent-sky",
      description: "Subject-wise curated academic resources for SY IT.",
      href: "/repository",
      stat: `${subjectsCount ?? 9} subjects`,
      icon: BookOpen,
    },
    {
      title: "Question Papers",
      accent: "accent-amber",
      description: "Previous DBATU exam papers organized by subject and year.",
      href: "/question-papers",
      stat: `${papersCount ?? 0} papers`,
      icon: FileSpreadsheet,
    },
    {
      title: "Mini Tools",
      accent: "accent-emerald",
      description: "Official DBATU SGPA calculator and 75% attendance tracker.",
      href: "/mini-tools",
      stat: "2 utilities",
      icon: Calculator,
    },
    {
      title: "Community",
      description: "Student-run notices and PDFs shared by classmates.",
      href: "/community",
      stat: "Live feed",
      accent: "accent-teal",
      icon: MessagesSquare,
    },
    {
      title: "Student Information",
      accent: "accent-indigo",
      description: "View registered Second-Year IT classmates in the directory.",
      href: "/directory",
      stat: `${studentCount} students`,
      icon: Users,
    },
  ];

  return (
    <PortalShell profile={profile}>
      <div className="space-y-6">
        {/* Welcome Header */}
        <section className="card-surface hero-banner rounded-2xl p-6 shadow-xs sm:p-8">
          <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                DBATU · Second-Year Information Technology
              </p>
              <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Welcome back, <span className="text-gradient">{profile.full_name}</span>
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {profile.department} · {profile.academic_year}
                {profile.roll_number ? ` · Roll No: ${profile.roll_number}` : ""}
              </p>
            </div>
            {profile.is_repo_admin && (
              <Link
                href="/question-papers"
                className="btn-secondary inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Repository Admin Access Enabled</span>
              </Link>
            )}
          </div>
        </section>

        {/* Main Section Cards */}
        <section aria-label="Portal Sections">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dashboardCards.map((card, idx) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  style={{ "--i": idx + 2 } as React.CSSProperties}
                  className={`group card-surface card-hover reveal ${card.accent} flex flex-col justify-between rounded-2xl p-5`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="icon-tile h-11 w-11 rounded-xl">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="chip-accent rounded-full px-2.5 py-1 text-xs font-semibold">
                        {card.stat}
                      </span>
                    </div>
                    <h2 className="mt-4 text-base font-bold text-slate-900">
                      {card.title}
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                      {card.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-1 text-xs font-bold text-indigo-700">
                    <span>Open section</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Recent Notices */}
        <section className="card-surface rounded-2xl p-6 shadow-xs" style={{ "--i": 9 } as React.CSSProperties}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recent Notices
              </h2>
              <p className="text-xs text-slate-500">
                Latest announcements from IT faculty and administration
              </p>
            </div>
            <Link
              href="/notices"
              className="text-xs font-bold text-indigo-700 transition-colors hover:text-fuchsia-600 hover:underline"
            >
              View all notices
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {recentNotices && recentNotices.length > 0 ? (
              (recentNotices as NoticeItem[]).map((notice, idx) => (
                <div
                  key={notice.id}
                  style={{ "--i": idx + 10 } as React.CSSProperties}
                  className={`reveal rounded-xl border p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-200/50 ${
                    notice.is_important
                      ? "border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/40"
                      : "border-indigo-100 bg-gradient-to-r from-indigo-50/60 to-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {notice.is_important && (
                        <span className="inline-flex animate-pulse items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          <Pin className="h-3 w-3" />
                          Important
                        </span>
                      )}
                      <h3 className="text-sm font-semibold text-slate-900">
                        {notice.title}
                      </h3>
                    </div>
                    <span className="text-xs text-slate-500">
                      {formatDate(notice.created_at)}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                    {notice.description}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    Published by {notice.publisher_name}
                  </p>
                </div>
              ))
            ) : (
              <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
                No notices have been published yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </PortalShell>
  );
}
