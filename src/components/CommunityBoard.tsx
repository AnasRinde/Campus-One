"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Download,
  Eye,
  FileText,
  Loader2,
  Megaphone,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { formatDate, formatFileSize } from "@/lib/format";
import { openStoredFile, randomId, safeStorageName } from "@/lib/storage-utils";
import { notifyPush } from "@/lib/push-client";
import type { CampusOneProfile, CommunityFile, CommunityNotice } from "@/lib/types";

const BUCKET = "campusone-community";
const MAX_BYTES = 25 * 1024 * 1024;

interface Props {
  initialNotices: CommunityNotice[];
  initialFiles: CommunityFile[];
  canPost: boolean;
  isSuperAdmin: boolean;
  profile: CampusOneProfile;
}

type Mode = "none" | "notice" | "file";

export default function CommunityBoard({
  initialNotices,
  initialFiles,
  canPost,
  isSuperAdmin,
  profile,
}: Props) {
  const [notices, setNotices] = useState<CommunityNotice[]>(initialNotices);
  const [files, setFiles] = useState<CommunityFile[]>(initialFiles);
  const [mode, setMode] = useState<Mode>("none");
  const [editing, setEditing] = useState<CommunityNotice | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const canModify = (posterId: string | null) =>
    isSuperAdmin || (canPost && posterId === profile.id);

  const reload = useCallback(async () => {
    const supabase = createBrowserSupabaseClient();
    const [{ data: n }, { data: f }] = await Promise.all([
      supabase.from("campusone_community_notices").select("*").order("created_at", { ascending: false }),
      supabase.from("campusone_community_files").select("*").order("created_at", { ascending: false }),
    ]);
    if (n) setNotices(n as CommunityNotice[]);
    if (f) setFiles(f as CommunityFile[]);
  }, []);

  // New posts appear on every open screen without a refresh.
  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel("campusone-community-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "campusone_community_notices" }, reload)
      .on("postgres_changes", { event: "*", schema: "public", table: "campusone_community_files" }, reload)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [reload]);

  function reset() {
    setMode("none");
    setEditing(null);
    setTitle("");
    setDescription("");
    setFile(null);
    setError(null);
  }

  function openNotice(n?: CommunityNotice) {
    setStatus(null);
    setError(null);
    setEditing(n ?? null);
    setTitle(n?.title ?? "");
    setDescription(n?.description ?? "");
    setFile(null);
    setMode("notice");
  }

  function openFileForm() {
    setStatus(null);
    reset();
    setMode("file");
  }

  async function submitNotice(e: React.FormEvent) {
    e.preventDefault();
    if (!canPost) return;
    setError(null);
    if (!title.trim() || !description.trim()) {
      setError("Please enter both a title and a message.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createBrowserSupabaseClient();
      if (editing) {
        const { error: err } = await supabase
          .from("campusone_community_notices")
          .update({ title: title.trim(), description: description.trim() })
          .eq("id", editing.id);
        if (err) return setError(err.message);
        setStatus("Community notice updated.");
      } else {
        const { data, error: err } = await supabase
          .from("campusone_community_notices")
          .insert({
            title: title.trim(),
            description: description.trim(),
            posted_by: profile.id,
            poster_name: profile.full_name,
          })
          .select("id")
          .single();
        if (err) return setError(err.message);
        if (data?.id) notifyPush("community_notice", data.id);
        setStatus("Community notice posted.");
      }
      reset();
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function submitFile(e: React.FormEvent) {
    e.preventDefault();
    if (!canPost) return;
    setError(null);
    if (!file) return setError("Choose a PDF to upload.");
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) return setError("Only PDF files can be shared in Community.");
    if (file.size > MAX_BYTES) return setError("The PDF is larger than 25 MB.");

    setBusy(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const storagePath = `${profile.id}/${randomId()}-${safeStorageName(file.name)}`;
      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, file, { contentType: "application/pdf", upsert: false });
      if (upErr) return setError(`Upload failed: ${upErr.message}`);

      const { data, error: dbErr } = await supabase
        .from("campusone_community_files")
        .insert({
          title: title.trim() || file.name.replace(/\.pdf$/i, ""),
          description: description.trim() || null,
          file_path: storagePath,
          file_name: file.name,
          file_size: file.size,
          posted_by: profile.id,
          poster_name: profile.full_name,
        })
        .select("id")
        .single();
      if (dbErr) {
        await supabase.storage.from(BUCKET).remove([storagePath]);
        return setError(dbErr.message);
      }
      if (data?.id) notifyPush("community_file", data.id);
      setStatus("PDF shared with the community.");
      reset();
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function deleteNotice(n: CommunityNotice) {
    if (!window.confirm(`Delete "${n.title}"?`)) return;
    const supabase = createBrowserSupabaseClient();
    const { error: err } = await supabase.from("campusone_community_notices").delete().eq("id", n.id);
    if (err) return setError(err.message);
    setNotices((p) => p.filter((x) => x.id !== n.id));
  }

  async function deleteFile(f: CommunityFile) {
    if (!window.confirm(`Delete "${f.title}"?`)) return;
    const supabase = createBrowserSupabaseClient();
    const { error: err } = await supabase.from("campusone_community_files").delete().eq("id", f.id);
    if (err) return setError(err.message);
    await supabase.storage.from(BUCKET).remove([f.file_path]);
    setFiles((p) => p.filter((x) => x.id !== f.id));
  }

  async function open(f: CommunityFile, download: boolean) {
    const msg = await openStoredFile(BUCKET, f.file_path, f.file_name, download);
    if (msg) setError(msg);
  }

  return (
    <div className="space-y-6">
      <div className="card-surface hero-banner flex flex-col justify-between gap-4 rounded-2xl p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
        <div>
          <h1 className="text-gradient text-2xl font-extrabold tracking-tight">Community</h1>
          <p className="mt-1 text-sm text-slate-600">
            Student-run notices and PDFs. These are separate from official faculty notices.
            {canPost ? "" : " Only students given community permission can post here."}
          </p>
        </div>
        {canPost && (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => openNotice()}
              className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Megaphone className="h-4 w-4" />
              <span>Post notice</span>
            </button>
            <button
              type="button"
              onClick={openFileForm}
              className="btn-secondary inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
            >
              <Plus className="h-4 w-4" />
              <span>Share a PDF</span>
            </button>
          </div>
        )}
      </div>

      {canPost && mode !== "none" && (
        <form
          onSubmit={mode === "notice" ? submitNotice : submitFile}
          className="card-surface animate-pop-in rounded-2xl p-5 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              {mode === "notice" ? (editing ? "Edit notice" : "New community notice") : "Share a PDF"}
            </h2>
            <button type="button" onClick={reset} aria-label="Close form" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 space-y-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={mode === "file" ? "Title (optional, defaults to file name)" : "Title"}
              maxLength={150}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={mode === "notice" ? 4 : 2}
              maxLength={4000}
              placeholder={mode === "notice" ? "Write your message…" : "Short description (optional)"}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
            {mode === "file" && (
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 px-4 py-3 text-sm text-indigo-700 transition hover:bg-indigo-50">
                <Paperclip className="h-4 w-4" />
                <span className="truncate">{file ? file.name : "Choose a PDF (max 25 MB)"}</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
            )}
          </div>
          {error && <p role="alert" className="mt-3 text-xs font-medium text-red-700">{error}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={reset} className="btn-secondary rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{mode === "notice" ? (editing ? "Save changes" : "Post notice") : "Upload PDF"}</span>
            </button>
          </div>
        </form>
      )}

      {mode === "none" && error && (
        <p role="alert" className="animate-shake rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}
      {status && (
        <p className="animate-pop-in rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{status}</p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-surface rounded-2xl p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="icon-tile accent-rose h-8 w-8 rounded-lg"><Megaphone className="h-4 w-4" /></span>
            <h2 className="text-base font-bold text-slate-900">Notices</h2>
          </div>
          <div className="mt-4 space-y-3">
            {notices.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
                No community notices yet.
              </p>
            ) : (
              notices.map((n) => (
                <article key={n.id} className="rounded-xl border border-rose-100 bg-gradient-to-r from-rose-50/60 to-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                    {canModify(n.posted_by) && (
                      <span className="flex shrink-0 gap-1">
                        <button type="button" onClick={() => openNotice(n)} aria-label="Edit notice" className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-indigo-700">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => deleteNotice(n)} aria-label="Delete notice" className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-red-600">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-600">{n.description}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    {n.poster_name} · {formatDate(n.created_at)}
                  </p>
                </article>
              ))
            )}
          </div>
        </section>

        <section className="card-surface rounded-2xl p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="icon-tile accent-violet h-8 w-8 rounded-lg"><FileText className="h-4 w-4" /></span>
            <h2 className="text-base font-bold text-slate-900">Shared PDFs</h2>
          </div>
          <div className="mt-4 space-y-3">
            {files.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
                No PDFs have been shared yet.
              </p>
            ) : (
              files.map((f) => (
                <article key={f.id} className="flex items-start gap-3 rounded-xl border border-violet-100 bg-gradient-to-r from-violet-50/60 to-white p-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-bold text-slate-900">{f.title}</h3>
                    {f.description && <p className="mt-1 text-xs text-slate-600">{f.description}</p>}
                    <p className="mt-1.5 text-xs text-slate-500">
                      {[formatFileSize(f.file_size), f.poster_name, formatDate(f.created_at)].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => open(f, false)} aria-label={`Open ${f.title}`} className="btn-secondary rounded-lg border border-slate-200 bg-white p-2 text-slate-600">
                      <Eye className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => open(f, true)} aria-label={`Download ${f.title}`} className="btn-secondary rounded-lg border border-slate-200 bg-white p-2 text-slate-600">
                      <Download className="h-4 w-4" />
                    </button>
                    {canModify(f.posted_by) && (
                      <button type="button" onClick={() => deleteFile(f)} aria-label={`Delete ${f.title}`} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </div>

      {!canPost && (
        <p className="flex items-center justify-center gap-2 text-center text-xs text-slate-500">
          <Users className="h-3.5 w-3.5" /> Ask a Super Admin if you should be able to post in Community.
        </p>
      )}
    </div>
  );
}
