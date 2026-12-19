"use client";

import { useEffect, useState } from "react";
import {
  FileSpreadsheet,
  Upload,
  Download,
  ExternalLink,
  Trash2,
  Loader2,
  X,
} from "lucide-react";
import { notifyPush } from "@/lib/push-client";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { canManageQuestionPapers } from "@/lib/auth-helpers";
import { formatDate, formatFileSize } from "@/lib/format";
import type {
  CampusOneProfile,
  QuestionPaperItem,
  SubjectItem,
} from "@/lib/types";

interface QuestionPapersBoardProps {
  initialPapers: QuestionPaperItem[];
  subjects: SubjectItem[];
  profile: CampusOneProfile;
}

const BUCKET = "campusone-question-papers";

export default function QuestionPapersBoard({
  initialPapers,
  subjects,
  profile,
}: QuestionPapersBoardProps) {
  const [papers, setPapers] = useState<QuestionPaperItem[]>(initialPapers);

  // The live listener refreshes the page data; pick up what the server sent.
  useEffect(() => {
    setPapers(initialPapers);
  }, [initialPapers]);
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [showUpload, setShowUpload] = useState(false);

  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || "");
  const [examYear, setExamYear] = useState(String(new Date().getFullYear()));
  const [examSession, setExamSession] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null);

  const canUpload = canManageQuestionPapers(profile);

  function canDelete(paper: QuestionPaperItem) {
    return (
      profile.role === "super_admin" ||
      (profile.is_repo_admin && paper.uploaded_by === profile.id)
    );
  }

  const availableYears = Array.from(
    new Set(papers.map((p) => p.exam_year))
  ).sort((a, b) => b - a);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!canUpload) return;
    setError(null);
    setStatusMsg(null);

    const parsedYear = Number(examYear);
    if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 2100) {
      setError("Enter a valid examination year (2000–2100).");
      return;
    }

    if (!file) {
      setError("Please select a PDF question paper to upload.");
      return;
    }

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Only PDF files are supported.");
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setError("PDF size must be 25 MB or less.");
      return;
    }

    setUploading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${profile.id}/${parsedYear}-${Date.now()}-${safeName}`;

      const { error: uploadErr } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, file, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadErr) {
        setError(`Upload failed: ${uploadErr.message}`);
        return;
      }

      const { data: inserted, error: insertErr } = await supabase
        .from("campusone_question_papers")
        .insert({
          title: title.trim(),
          subject_id: subjectId,
          exam_year: parsedYear,
          exam_session: examSession.trim() || null,
          file_path: storagePath,
          file_name: file.name,
          file_size: file.size,
          uploaded_by: profile.id,
          uploader_name: profile.full_name,
        })
        .select("*, subject:campusone_subjects(id, code, name, short_code)")
        .single();

      if (insertErr) {
        await supabase.storage.from(BUCKET).remove([storagePath]);
        setError(insertErr.message);
        return;
      }

      notifyPush("question_paper", (inserted as QuestionPaperItem).id);
      setPapers((prev) => [inserted as QuestionPaperItem, ...prev]);
      setTitle("");
      setExamSession("");
      setFile(null);
      setShowUpload(false);
      setStatusMsg(`Uploaded question paper "${inserted.title}".`);
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(paper: QuestionPaperItem) {
    if (!window.confirm(`Remove question paper "${paper.title}"?`)) return;
    setError(null);
    setStatusMsg(null);
    const supabase = createBrowserSupabaseClient();

    const { error: dbErr } = await supabase
      .from("campusone_question_papers")
      .delete()
      .eq("id", paper.id);

    if (dbErr) {
      setError(dbErr.message);
      return;
    }

    await supabase.storage.from(BUCKET).remove([paper.file_path]);
    setPapers((prev) => prev.filter((p) => p.id !== paper.id));
    setStatusMsg(`Removed "${paper.title}".`);
  }

  async function openPaper(paper: QuestionPaperItem, download: boolean) {
    setLoadingFileId(`${paper.id}-${download ? "dl" : "view"}`);
    setError(null);
    try {
      const params = new URLSearchParams({
        bucket: BUCKET,
        path: paper.file_path,
        download: download ? "1" : "0",
        name: paper.file_name,
      });
      const res = await fetch(`/api/files/download?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || "Could not open paper.");
        return;
      }
      if (download) {
        const a = document.createElement("a");
        a.href = data.url;
        a.download = paper.file_name;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        window.open(data.url, "_blank", "noopener,noreferrer");
      }
    } finally {
      setLoadingFileId(null);
    }
  }

  const filteredPapers = papers.filter((paper) => {
    const matchSubject =
      subjectFilter === "all" || paper.subject_id === subjectFilter;
    const matchYear =
      yearFilter === "all" || String(paper.exam_year) === yearFilter;
    return matchSubject && matchYear;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 card-surface hero-banner rounded-2xl p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
        <div>
          <h1 className="text-gradient text-2xl font-extrabold tracking-tight">
            Question Papers
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Previous DBATU examination papers organized by subject and examination year.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter papers by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.short_code} — {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter papers by examination year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Years</option>
            {availableYears.map((yr) => (
              <option key={yr} value={String(yr)}>
                {yr}
              </option>
            ))}
          </select>

          {canUpload && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setShowUpload((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg btn-primary px-4 py-2 text-xs font-medium text-white"
            >
              <Upload className="h-4 w-4" />
              <span>Upload Paper</span>
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {statusMsg}
        </div>
      )}
      {error && !showUpload && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {showUpload && canUpload && (
        <form
          onSubmit={handleUpload}
          className="card-surface rounded-xl p-6 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Upload Question Paper (PDF)
            </h2>
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="rounded p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Paper Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. DSA End Semester Examination Paper"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Subject
              </label>
              <select
                required
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.short_code} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Examination Year
              </label>
              <input
                type="number"
                required
                min={2000}
                max={2100}
                value={examYear}
                onChange={(e) => setExamYear(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Session (optional)
              </label>
              <input
                type="text"
                value={examSession}
                onChange={(e) => setExamSession(e.target.value)}
                placeholder="e.g. Winter / Summer / Mid-Sem"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                PDF File (max 25 MB)
              </label>
              <input
                type="file"
                required
                accept="application/pdf,.pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="mt-1.5 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-slate-50 file:px-3.5 file:py-2 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100"
              />
            </div>
          </div>

          {error && <p className="mt-3 text-xs font-medium text-red-700">{error}</p>}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-lg btn-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{uploading ? "Uploading..." : "Upload Question Paper"}</span>
            </button>
          </div>
        </form>
      )}

      {filteredPapers.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredPapers.map((paper) => (
            <article
              key={paper.id}
              className="flex flex-col justify-between card-surface rounded-xl p-5 shadow-xs"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {paper.subject?.short_code || "Subject"} · {paper.subject?.name}
                  </span>
                  <span className="rounded bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {paper.exam_year}
                    {paper.exam_session ? ` · ${paper.exam_session}` : ""}
                  </span>
                </div>

                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  {paper.title}
                </h2>
                <p className="mt-2 text-xs text-slate-500">
                  Uploaded {formatDate(paper.created_at)}
                  {paper.file_size ? ` · ${formatFileSize(paper.file_size)}` : ""}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={loadingFileId === `${paper.id}-view`}
                    onClick={() => openPaper(paper, false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 btn-secondary disabled:opacity-60"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    disabled={loadingFileId === `${paper.id}-dl`}
                    onClick={() => openPaper(paper, true)}
                    className="inline-flex items-center gap-1.5 rounded-lg btn-primary px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </button>
                </div>

                {canDelete(paper) && (
                  <button
                    type="button"
                    onClick={() => handleDelete(paper)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center">
          <FileSpreadsheet className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            No question papers found
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Question papers uploaded by an authorized Repository Admin or Super Admin will appear here.
          </p>
        </div>
      )}
    </div>
  );
}
