"use client";

import { useEffect, useState } from "react";
import {
  FileText,
  Upload,
  Download,
  ExternalLink,
  Trash2,
  Loader2,
  X,
} from "lucide-react";
import { notifyPush } from "@/lib/push-client";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { formatDate, formatFileSize } from "@/lib/format";
import type {
  CampusOneProfile,
  FacultyNoteItem,
  SubjectItem,
} from "@/lib/types";

interface FacultyNotesBoardProps {
  initialNotes: FacultyNoteItem[];
  subjects: SubjectItem[];
  profile: CampusOneProfile;
}

const BUCKET = "campusone-faculty-notes";

export default function FacultyNotesBoard({
  initialNotes,
  subjects,
  profile,
}: FacultyNotesBoardProps) {
  const [notes, setNotes] = useState<FacultyNoteItem[]>(initialNotes);

  // The live listener refreshes the page data; pick up what the server sent.
  useEffect(() => {
    setNotes(initialNotes);
  }, [initialNotes]);
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [showUpload, setShowUpload] = useState(false);

  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || "");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null);

  const canUpload =
    profile.role === "faculty" || profile.role === "super_admin";

  function canDelete(note: FacultyNoteItem) {
    return (
      profile.role === "super_admin" ||
      (profile.role === "faculty" && note.uploaded_by === profile.id)
    );
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!canUpload) return;
    setError(null);
    setStatusMsg(null);

    if (!file) {
      setError("Please select a PDF file to upload.");
      return;
    }

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Only PDF documents are supported for Faculty Notes.");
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
      const storagePath = `${profile.id}/${Date.now()}-${safeName}`;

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
        .from("campusone_faculty_notes")
        .insert({
          title: title.trim(),
          subject_id: subjectId,
          description: description.trim() || null,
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

      notifyPush("faculty_note", (inserted as FacultyNoteItem).id);
      setNotes((prev) => [inserted as FacultyNoteItem, ...prev]);
      setTitle("");
      setDescription("");
      setFile(null);
      setShowUpload(false);
      setStatusMsg(`Uploaded "${inserted.title}" successfully.`);
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(note: FacultyNoteItem) {
    if (!window.confirm(`Remove note "${note.title}"?`)) return;
    setError(null);
    setStatusMsg(null);
    const supabase = createBrowserSupabaseClient();

    const { error: dbErr } = await supabase
      .from("campusone_faculty_notes")
      .delete()
      .eq("id", note.id);

    if (dbErr) {
      setError(dbErr.message);
      return;
    }

    await supabase.storage.from(BUCKET).remove([note.file_path]);
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
    setStatusMsg(`Deleted "${note.title}".`);
  }

  async function openDocument(note: FacultyNoteItem, download: boolean) {
    setLoadingFileId(`${note.id}-${download ? "dl" : "view"}`);
    setError(null);
    try {
      const params = new URLSearchParams({
        bucket: BUCKET,
        path: note.file_path,
        download: download ? "1" : "0",
        name: note.file_name,
      });
      const res = await fetch(`/api/files/download?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || "Could not open file.");
        return;
      }
      if (download) {
        const a = document.createElement("a");
        a.href = data.url;
        a.download = note.file_name;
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

  const filteredNotes =
    selectedSubject === "all"
      ? notes
      : notes.filter((n) => n.subject_id === selectedSubject);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 card-surface hero-banner rounded-2xl p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
        <div>
          <h1 className="text-gradient text-2xl font-extrabold tracking-tight">
            Faculty Notes
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Lecture notes and PDF handouts uploaded by IT faculty (separate from the Academic Repository).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter notes by subject"
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.short_code} — {s.name}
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
              <span>Upload Note (PDF)</span>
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
              Upload Faculty Note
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
                Document Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Unit 2 - Linked Lists & Stacks"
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

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                Short Description (optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief topic summary or module reference"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                PDF Document (max 25 MB)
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
              <span>{uploading ? "Uploading..." : "Upload Note"}</span>
            </button>
          </div>
        </form>
      )}

      {filteredNotes.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredNotes.map((note) => (
            <article
              key={note.id}
              className="flex flex-col justify-between card-surface rounded-xl p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {note.subject?.short_code || "Subject"} · {note.subject?.name}
                  </span>
                  <span className="text-xs text-slate-500">
                    {formatDate(note.created_at)}
                  </span>
                </div>

                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  {note.title}
                </h2>
                {note.description && (
                  <p className="mt-1 text-sm text-slate-600">{note.description}</p>
                )}

                <p className="mt-2.5 text-xs text-slate-500">
                  Uploaded by <span className="font-medium">{note.uploader_name}</span>
                  {note.file_size ? ` · ${formatFileSize(note.file_size)}` : ""}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={loadingFileId === `${note.id}-view`}
                    onClick={() => openDocument(note, false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 btn-secondary disabled:opacity-60"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    disabled={loadingFileId === `${note.id}-dl`}
                    onClick={() => openDocument(note, true)}
                    className="inline-flex items-center gap-1.5 rounded-lg btn-primary px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </button>
                </div>

                {canDelete(note) && (
                  <button
                    type="button"
                    onClick={() => handleDelete(note)}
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
          <FileText className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            No faculty notes available yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Notes uploaded by faculty members will appear here organized by subject.
          </p>
        </div>
      )}
    </div>
  );
}
