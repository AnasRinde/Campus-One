"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  FolderOpen,
  FileText,
  Plus,
  Trash2,
  Loader2,
  X,
  ArrowRight,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { SubjectItem, SubjectStats } from "@/lib/types";

const ACCENTS = [
  "accent-indigo",
  "accent-rose",
  "accent-amber",
  "accent-emerald",
  "accent-sky",
  "accent-violet",
];

interface Props {
  initialSubjects: SubjectItem[];
  initialStats: SubjectStats[];
  canManage: boolean;
}

export default function RepositoryHome({
  initialSubjects,
  initialStats,
  canManage,
}: Props) {
  const [subjects, setSubjects] = useState<SubjectItem[]>(initialSubjects);
  const [stats, setStats] = useState<SubjectStats[]>(initialStats);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [credits, setCredits] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const supabase = createBrowserSupabaseClient();
    const [{ data: s }, { data: st }] = await Promise.all([
      supabase
        .from("campusone_subjects")
        .select("*")
        .order("display_order", { ascending: true }),
      supabase.rpc("campusone_repo_subject_stats"),
    ]);
    if (s) setSubjects(s as SubjectItem[]);
    if (st) setStats(st as SubjectStats[]);
  }, []);

  // Keep the grid current when anyone adds/removes subjects, folders or files.
  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(reload, 400);
    };
    const channel = supabase
      .channel("campusone-repo-home")
      .on("postgres_changes", { event: "*", schema: "public", table: "campusone_subjects" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "campusone_repo_files" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "campusone_repo_folders" }, schedule)
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [reload]);

  function statFor(id: string) {
    return stats.find((s) => s.subject_id === id);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const cleanName = name.trim();
    const cleanShort = (shortCode.trim() || cleanName.slice(0, 6)).toUpperCase();
    if (!cleanName) {
      setError("Enter a subject name.");
      return;
    }
    const creditsNum = credits.trim() === "" ? null : Number(credits);
    if (creditsNum !== null && (Number.isNaN(creditsNum) || creditsNum < 0 || creditsNum > 99)) {
      setError("Credits must be a number between 0 and 99.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const nextOrder = subjects.reduce((m, s) => Math.max(m, s.display_order), 0) + 1;
      const { error: err } = await supabase.from("campusone_subjects").insert({
        code: cleanShort,
        short_code: cleanShort,
        name: cleanName,
        default_credits: creditsNum,
        is_coming_soon: false,
        display_order: nextOrder,
      });
      if (err) {
        setError(
          err.code === "23505"
            ? `A subject with code "${cleanShort}" already exists. Pick a different short code.`
            : err.message
        );
        return;
      }
      setName("");
      setShortCode("");
      setCredits("");
      setShowForm(false);
      setStatus(`Added subject "${cleanName}".`);
      await reload();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(subject: SubjectItem) {
    setError(null);
    setStatus(null);
    const st = statFor(subject.id);
    if ((st?.file_count ?? 0) > 0 || (st?.folder_count ?? 0) > 0) {
      setError(
        `"${subject.name}" still has ${st?.folder_count ?? 0} folder(s) and ${st?.file_count ?? 0} file(s). Open it and delete its contents first.`
      );
      return;
    }
    if (!window.confirm(`Remove the subject "${subject.name}"?`)) return;

    const supabase = createBrowserSupabaseClient();
    const { error: err } = await supabase
      .from("campusone_subjects")
      .delete()
      .eq("id", subject.id);
    if (err) {
      setError(
        err.code === "23503"
          ? `"${subject.name}" is still used by faculty notes, question papers, folders or files, so it can't be removed yet.`
          : err.message
      );
      return;
    }
    setStatus(`Removed "${subject.name}".`);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="card-surface hero-banner flex flex-col justify-between gap-4 rounded-2xl p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
        <div>
          <h1 className="text-gradient text-2xl font-extrabold tracking-tight">
            Academic Repository
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Subject-wise study material for DBATU Second-Year Information Technology.
            {canManage
              ? " As a Repository Admin you can add subjects, create folders and upload any file."
              : ""}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setShowForm((v) => !v);
              setError(null);
            }}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
          >
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{showForm ? "Cancel" : "Add Subject"}</span>
          </button>
        )}
      </div>

      {canManage && showForm && (
        <form
          onSubmit={handleAdd}
          className="card-surface animate-pop-in rounded-2xl p-5 shadow-xs"
        >
          <div className="grid gap-3 sm:grid-cols-6">
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700">Subject name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Database Management Systems"
                maxLength={120}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Short code</label>
              <input
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value)}
                placeholder="DBMS"
                maxLength={12}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Credits</label>
              <input
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                placeholder="optional"
                inputMode="decimal"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{saving ? "Adding..." : "Add subject"}</span>
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="animate-shake rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {status && (
        <p className="animate-pop-in rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {status}
        </p>
      )}

      {subjects.length === 0 ? (
        <p className="card-surface rounded-2xl border-dashed py-12 text-center text-sm text-slate-500">
          No subjects yet.{canManage ? " Use “Add Subject” to create the first one." : ""}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject, idx) => {
            const st = statFor(subject.id);
            const files = st?.file_count ?? 0;
            const folders = st?.folder_count ?? 0;
            return (
              <div
                key={subject.id}
                style={{ "--i": idx + 1 } as React.CSSProperties}
                className={`group card-surface card-hover ${ACCENTS[idx % ACCENTS.length]} relative flex flex-col justify-between rounded-2xl p-5 shadow-xs`}
              >
                <Link
                  href={`/repository/${subject.id}`}
                  className="absolute inset-0 z-0 rounded-2xl"
                  aria-label={`Open ${subject.name}`}
                />
                <div className="pointer-events-none relative z-10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="chip-accent inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold">
                      <BookOpen className="h-3.5 w-3.5" />
                      {subject.short_code}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                        files > 0
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-white/80 text-slate-500"
                      }`}
                    >
                      {files > 0 ? "AVAILABLE" : "EMPTY"}
                    </span>
                  </div>
                  <h2 className="mt-4 text-base font-bold text-slate-900">{subject.name}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {subject.semester_label}
                    {subject.default_credits ? ` · ${subject.default_credits} Credits` : ""}
                  </p>
                </div>

                <div className="pointer-events-none relative z-10 mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <FolderOpen className="h-3.5 w-3.5" />
                      {folders}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" />
                      {files}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-indigo-700">
                    Open
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                  </span>
                </div>

                {canManage && (
                  <button
                    type="button"
                    onClick={() => handleDelete(subject)}
                    title="Remove subject"
                    aria-label={`Remove ${subject.name}`}
                    className="absolute right-3 top-14 z-20 rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
