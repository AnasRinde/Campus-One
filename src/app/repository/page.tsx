import Link from "next/link";
import { BookOpen, Clock, Settings } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import PortalShell from "@/components/PortalShell";
import type { SubjectItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AcademicRepositoryPage() {
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const { data: subjects } = await supabase
    .from("campusone_subjects")
    .select("*")
    .order("display_order", { ascending: true });

  const subjectList = (subjects ?? []) as SubjectItem[];

  return (
    <PortalShell profile={profile}>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Academic Repository
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Subject-wise curated academic resources for DBATU Second-Year Information Technology.
            </p>
          </div>
          {profile.role === "super_admin" && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Settings className="h-4 w-4" />
              <span>Edit Subjects</span>
            </Link>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjectList.map((subject) => (
            <div
              key={subject.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#1e3a8a]">
                    <BookOpen className="h-3.5 w-3.5" />
                    {subject.short_code}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-slate-700">
                    <Clock className="h-3 w-3" />
                    {subject.is_coming_soon ? "COMING SOON" : "AVAILABLE"}
                  </span>
                </div>

                <h2 className="mt-4 text-base font-semibold text-slate-900">
                  {subject.name}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {subject.semester_label}
                  {subject.default_credits
                    ? ` · ${subject.default_credits} Credits`
                    : ""}
                </p>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                Curated study material will be published here soon.
              </div>
            </div>
          ))}
        </div>
      </div>
    </PortalShell>
  );
}
