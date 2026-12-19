"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Download,
  Eye,
  File as FileIcon,
  FileArchive,
  FileImage,
  FileText,
  FileVideo,
  FolderOpen,
  FolderPlus,
  FolderUp,
  Home,
  Loader2,
  Trash2,
  Upload,
  UploadCloud,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { formatDate, formatFileSize } from "@/lib/format";
import { openStoredFile, randomId, safeStorageName } from "@/lib/storage-utils";
import type { CampusOneProfile, RepoFile, RepoFolder, SubjectItem } from "@/lib/types";

const BUCKET = "campusone-repository";
const MAX_BYTES = 50 * 1024 * 1024;
const POOL_SIZE = 3;

interface Props {
  subject: SubjectItem;
  initialFolders: RepoFolder[];
  initialFiles: RepoFile[];
  canManage: boolean;
  profile: CampusOneProfile;
}

interface PendingFile {
  file: File;
  /** Path relative to the folder being uploaded into, e.g. "Unit 1/notes.pdf" */
  path: string;
}

function iconFor(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"].includes(ext)) return FileImage;
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return FileArchive;
  if (["mp4", "mov", "mkv", "webm", "avi"].includes(ext)) return FileVideo;
  if (["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt", "md", "csv"].includes(ext))
    return FileText;
  return FileIcon;
}

function readAllEntries(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  return new Promise((resolve, reject) => {
    const all: FileSystemEntry[] = [];
    const next = () =>
      reader.readEntries((batch) => {
        if (batch.length === 0) resolve(all);
        else {
          all.push(...batch);
          next();
        }
      }, reject);
    next();
  });
}

async function walkEntry(entry: FileSystemEntry, prefix: string, out: PendingFile[]) {
  if (entry.isFile) {
    const file = await new Promise<File>((res, rej) =>
      (entry as FileSystemFileEntry).file(res, rej)
    );
    out.push({ file, path: `${prefix}${file.name}` });
  } else if (entry.isDirectory) {
    const children = await readAllEntries((entry as FileSystemDirectoryEntry).createReader());
    for (const child of children) {
      await walkEntry(child, `${prefix}${entry.name}/`, out);
    }
  }
}

async function collectDropped(dt: DataTransfer): Promise<PendingFile[]> {
  // Entries must be grabbed synchronously, before any await.
  const entries = Array.from(dt.items ?? [])
    .filter((i) => i.kind === "file")
    .map((i) => (typeof i.webkitGetAsEntry === "function" ? i.webkitGetAsEntry() : null));
  const plainFiles = Array.from(dt.files ?? []);

  if (entries.length === 0 || entries.some((e) => !e)) {
    return plainFiles.map((f) => ({ file: f, path: f.name }));
  }
  const out: PendingFile[] = [];
  for (const entry of entries) {
    if (entry) await walkEntry(entry, "", out);
  }
  return out;
}

export default function RepositoryBrowser({
  subject,
  initialFolders,
  initialFiles,
  canManage,
  profile,
}: Props) {
  const [folders, setFolders] = useState<RepoFolder[]>(initialFolders);
  const [files, setFiles] = useState<RepoFile[]>(initialFiles);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const foldersRef = useRef<RepoFolder[]>(initialFolders);
  const dragDepth = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const setFolderState = useCallback((next: RepoFolder[]) => {
    foldersRef.current = next;
    setFolders(next);
  }, []);

  const reload = useCallback(async () => {
    const supabase = createBrowserSupabaseClient();
    const [{ data: f }, { data: fl }] = await Promise.all([
      supabase
        .from("campusone_repo_folders")
        .select("*")
        .eq("subject_id", subject.id)
        .order("name", { ascending: true }),
      supabase
        .from("campusone_repo_files")
        .select("*")
        .eq("subject_id", subject.id)
        .order("created_at", { ascending: false }),
    ]);
    if (f) setFolderState(f as RepoFolder[]);
    if (fl) setFiles(fl as RepoFile[]);
  }, [subject.id, setFolderState]);

  // Live updates from other admins / devices.
  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(reload, 400);
    };
    const channel = supabase
      .channel(`campusone-repo-${subject.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "campusone_repo_folders" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "campusone_repo_files" }, schedule)
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [subject.id, reload]);

  // If the folder we are standing in gets deleted elsewhere, go back to the top.
  useEffect(() => {
    if (currentId && !folders.some((f) => f.id === currentId)) setCurrentId(null);
  }, [folders, currentId]);

  const breadcrumb = useMemo(() => {
    const trail: RepoFolder[] = [];
    let cursor = currentId;
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor)) {
      guard.add(cursor);
      const f = folders.find((x) => x.id === cursor);
      if (!f) break;
      trail.unshift(f);
      cursor = f.parent_id;
    }
    return trail;
  }, [folders, currentId]);

  const childFolders = useMemo(
    () =>
      folders
        .filter((f) => f.parent_id === currentId)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    [folders, currentId]
  );
  const currentFiles = useMemo(
    () => files.filter((f) => f.folder_id === currentId),
    [files, currentId]
  );

  function itemCount(folderId: string) {
    return (
      folders.filter((f) => f.parent_id === folderId).length +
      files.filter((f) => f.folder_id === folderId).length
    );
  }

  async function createFolderRow(parentId: string | null, rawName: string) {
    const supabase = createBrowserSupabaseClient();
    const name = rawName.replace(/[\\/]/g, " ").trim().slice(0, 120);
    if (!name) return { error: "Enter a folder name." as string, folder: null };

    const { data, error: err } = await supabase
      .from("campusone_repo_folders")
      .insert({
        subject_id: subject.id,
        parent_id: parentId,
        name,
        created_by: profile.id,
      })
      .select("*")
      .single();

    if (err) {
      if (err.code === "23505") {
        // Already exists (maybe created a moment ago): reuse it.
        const { data: fresh } = await supabase
          .from("campusone_repo_folders")
          .select("*")
          .eq("subject_id", subject.id);
        if (fresh) setFolderState(fresh as RepoFolder[]);
        const existing = (fresh as RepoFolder[] | null)?.find(
          (f) => f.parent_id === parentId && f.name.toLowerCase() === name.toLowerCase()
        );
        if (existing) return { error: null, folder: existing, existed: true };
        return { error: `A folder named "${name}" already exists here.`, folder: null };
      }
      return { error: err.message, folder: null };
    }
    const row = data as RepoFolder;
    setFolderState([...foldersRef.current.filter((f) => f.id !== row.id), row]);
    return { error: null, folder: row, existed: false };
  }

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const result = await createFolderRow(currentId, newFolderName);
    if (result.error) {
      setError(result.error);
      return;
    }
    if ("existed" in result && result.existed) {
      setError(`A folder named "${newFolderName.trim()}" already exists here.`);
      return;
    }
    setNewFolderName("");
    setShowNewFolder(false);
    setStatus(`Created folder "${result.folder?.name}".`);
  }

  /** Finds or creates nested folders for ["A","B"] under baseId. Returns the deepest id. */
  async function ensureFolderPath(baseId: string | null, segments: string[]) {
    let parent = baseId;
    for (const seg of segments) {
      const clean = seg.replace(/[\\/]/g, " ").trim();
      if (!clean) continue;
      const existing = foldersRef.current.find(
        (f) => f.parent_id === parent && f.name.toLowerCase() === clean.toLowerCase()
      );
      if (existing) {
        parent = existing.id;
        continue;
      }
      const res = await createFolderRow(parent, clean);
      if (!res.folder) throw new Error(res.error || "Could not create folder.");
      parent = res.folder.id;
    }
    return parent;
  }

  async function uploadPending(items: PendingFile[]) {
    if (!canManage || items.length === 0) return;
    setError(null);
    setStatus(null);

    // Ignore OS junk files and enforce the 50 MB limit.
    const usable: PendingFile[] = [];
    const skipped: string[] = [];
    for (const it of items) {
      if (it.file.name === ".DS_Store" || it.file.name === "Thumbs.db") continue;
      if (it.file.size > MAX_BYTES) {
        skipped.push(`${it.file.name} (over 50 MB)`);
        continue;
      }
      usable.push(it);
    }
    if (usable.length === 0) {
      setError(
        skipped.length ? `Nothing uploaded: ${skipped.join(", ")}.` : "No files to upload."
      );
      return;
    }

    setUploading(true);
    setProgress({ done: 0, total: usable.length });
    const supabase = createBrowserSupabaseClient();
    const failed: string[] = [...skipped];
    let succeeded = 0;

    try {
      // 1) Create every needed folder first, one at a time (avoids duplicate races).
      const targetFor = new Map<PendingFile, string | null>();
      for (const it of usable) {
        const segs = it.path.split("/").filter(Boolean);
        segs.pop(); // file name
        try {
          targetFor.set(it, await ensureFolderPath(currentId, segs));
        } catch (err) {
          failed.push(`${it.path} (${err instanceof Error ? err.message : "folder error"})`);
        }
      }

      // 2) Upload files with a small parallel pool.
      const queue = usable.filter((it) => targetFor.has(it));
      let cursor = 0;
      const worker = async () => {
        while (cursor < queue.length) {
          const it = queue[cursor++];
          const folderId = targetFor.get(it) ?? null;
          const storagePath = `${subject.id}/${randomId()}-${safeStorageName(it.file.name)}`;
          try {
            const { error: upErr } = await supabase.storage
              .from(BUCKET)
              .upload(storagePath, it.file, {
                contentType: it.file.type || "application/octet-stream",
                upsert: false,
              });
            if (upErr) throw new Error(upErr.message);

            const { error: dbErr } = await supabase.from("campusone_repo_files").insert({
              subject_id: subject.id,
              folder_id: folderId,
              title: it.file.name,
              file_path: storagePath,
              file_name: it.file.name,
              file_size: it.file.size,
              mime_type: it.file.type || null,
              uploaded_by: profile.id,
              uploader_name: profile.full_name,
            });
            if (dbErr) {
              await supabase.storage.from(BUCKET).remove([storagePath]);
              throw new Error(dbErr.message);
            }
            succeeded++;
          } catch (err) {
            failed.push(`${it.file.name} (${err instanceof Error ? err.message : "failed"})`);
          } finally {
            setProgress((p) => ({ ...p, done: p.done + 1 }));
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(POOL_SIZE, queue.length) }, worker));
    } finally {
      await reload();
      setUploading(false);
      if (succeeded > 0) {
        setStatus(`Uploaded ${succeeded} file${succeeded === 1 ? "" : "s"}.`);
      }
      if (failed.length > 0) {
        setError(`Could not upload: ${failed.slice(0, 4).join("; ")}${failed.length > 4 ? ` and ${failed.length - 4} more` : ""}.`);
      }
    }
  }

  function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files ?? []);
    e.target.value = "";
    void uploadPending(
      list.map((f) => ({
        file: f,
        // Folder picks carry "Folder/sub/file"; plain file picks carry just the name.
        path: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
      }))
    );
  }

  async function onDrop(e: React.DragEvent) {
    e.preventDefault();
    dragDepth.current = 0;
    setDragOver(false);
    if (!canManage || uploading) return;
    const items = await collectDropped(e.dataTransfer);
    void uploadPending(items);
  }

  async function handleOpen(file: RepoFile, download: boolean) {
    setError(null);
    const msg = await openStoredFile(BUCKET, file.file_path, file.file_name, download);
    if (msg) setError(msg);
  }

  async function handleDeleteFile(file: RepoFile) {
    if (!window.confirm(`Delete "${file.title}"? This cannot be undone.`)) return;
    setError(null);
    setStatus(null);
    const supabase = createBrowserSupabaseClient();
    const { error: dbErr } = await supabase
      .from("campusone_repo_files")
      .delete()
      .eq("id", file.id);
    if (dbErr) {
      setError(dbErr.message);
      return;
    }
    await supabase.storage.from(BUCKET).remove([file.file_path]);
    setFiles((prev) => prev.filter((f) => f.id !== file.id));
    setStatus(`Deleted "${file.title}".`);
  }

  async function handleDeleteFolder(folder: RepoFolder) {
    setError(null);
    setStatus(null);
    const n = itemCount(folder.id);
    if (n > 0) {
      setError(
        `"${folder.name}" still contains ${n} item${n === 1 ? "" : "s"}. Open it and delete the contents first.`
      );
      return;
    }
    if (!window.confirm(`Delete the empty folder "${folder.name}"?`)) return;
    const supabase = createBrowserSupabaseClient();
    const { error: dbErr } = await supabase
      .from("campusone_repo_folders")
      .delete()
      .eq("id", folder.id);
    if (dbErr) {
      setError(
        dbErr.code === "23503"
          ? `"${folder.name}" is not empty. Refresh and delete its contents first.`
          : dbErr.message
      );
      return;
    }
    setFolderState(foldersRef.current.filter((f) => f.id !== folder.id));
    setStatus(`Deleted folder "${folder.name}".`);
  }

  const totalHere = childFolders.length + currentFiles.length;

  return (
    <div
      className="relative space-y-5"
      onDragEnter={(e) => {
        if (!canManage || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        dragDepth.current++;
        setDragOver(true);
      }}
      onDragOver={(e) => {
        if (canManage && e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragOver(false);
      }}
      onDrop={onDrop}
    >
      {/* Header */}
      <div className="card-surface hero-banner rounded-2xl p-6 shadow-xs sm:p-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs font-semibold text-slate-500">
          <Link href="/repository" className="inline-flex items-center gap-1 hover:text-indigo-700">
            <Home className="h-3.5 w-3.5" /> Repository
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <button
            type="button"
            onClick={() => setCurrentId(null)}
            className={currentId ? "hover:text-indigo-700" : "text-indigo-700"}
          >
            {subject.short_code}
          </button>
          {breadcrumb.map((f, i) => (
            <span key={f.id} className="inline-flex items-center gap-1">
              <ChevronRight className="h-3.5 w-3.5" />
              <button
                type="button"
                onClick={() => setCurrentId(f.id)}
                className={i === breadcrumb.length - 1 ? "text-indigo-700" : "hover:text-indigo-700"}
              >
                {f.name}
              </button>
            </span>
          ))}
        </nav>
        <h1 className="text-gradient mt-3 text-2xl font-extrabold tracking-tight">{subject.name}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {subject.semester_label}
          {subject.default_credits ? ` · ${subject.default_credits} Credits` : ""}
        </p>

        {canManage && (
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Upload className="h-4 w-4" />
              <span>Upload files</span>
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => folderInputRef.current?.click()}
              className="btn-secondary inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
            >
              <FolderUp className="h-4 w-4" />
              <span>Upload a folder</span>
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => {
                setShowNewFolder((v) => !v);
                setError(null);
              }}
              className="btn-secondary inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
            >
              <FolderPlus className="h-4 w-4" />
              <span>New folder</span>
            </button>
            <input ref={fileInputRef} type="file" multiple className="hidden" onChange={onPickFiles} />
            <input
              ref={folderInputRef}
              type="file"
              className="hidden"
              onChange={onPickFiles}
              {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
            />
          </div>
        )}

        {canManage && showNewFolder && (
          <form onSubmit={handleCreateFolder} className="animate-pop-in mt-4 flex flex-wrap items-center gap-2">
            <input
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name, e.g. Unit 1 Notes"
              maxLength={120}
              className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <button type="submit" className="btn-primary rounded-xl px-4 py-2 text-sm font-semibold text-white">
              Create
            </button>
          </form>
        )}
      </div>

      {/* Upload progress */}
      {uploading && (
        <div className="card-surface animate-pop-in rounded-2xl p-4" role="status" aria-live="polite">
          <div className="flex items-center gap-2 text-sm font-semibold text-indigo-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            Uploading {Math.min(progress.done + 1, progress.total)} of {progress.total}…
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-indigo-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 transition-all duration-300"
              style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
            />
          </div>
        </div>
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

      {/* Contents */}
      <div className="card-surface rounded-2xl p-3 shadow-xs sm:p-4">
        {totalHere === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
            <UploadCloud className="animate-float h-10 w-10 text-indigo-400" />
            <p className="text-sm font-semibold text-slate-700">
              {currentId ? "This folder is empty" : "Nothing here yet"}
            </p>
            <p className="max-w-sm text-xs text-slate-500">
              {canManage
                ? "Drag files or whole folders anywhere on this page, or use the buttons above."
                : "Study material for this subject will appear here once it is uploaded."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {childFolders.map((folder) => {
              const n = itemCount(folder.id);
              return (
                <li
                  key={folder.id}
                  className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-amber-50/60 sm:px-3"
                >
                  <button
                    type="button"
                    onClick={() => setCurrentId(folder.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                      <FolderOpen className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-900">{folder.name}</span>
                      <span className="block text-xs text-slate-500">
                        {n} item{n === 1 ? "" : "s"}
                      </span>
                    </span>
                  </button>
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => handleDeleteFolder(folder)}
                      title="Delete folder"
                      aria-label={`Delete folder ${folder.name}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              );
            })}

            {currentFiles.map((file) => {
              const Icon = iconFor(file.file_name);
              return (
                <li
                  key={file.id}
                  className="group flex flex-wrap items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-indigo-50/60 sm:px-3"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{file.title}</p>
                    <p className="text-xs text-slate-500">
                      {[formatFileSize(file.file_size), formatDate(file.created_at), file.uploader_name]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpen(file, false)}
                      title="Open in a new tab"
                      aria-label={`Open ${file.title}`}
                      className="btn-secondary rounded-lg border border-slate-200 bg-white p-2 text-slate-600"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpen(file, true)}
                      title="Download"
                      aria-label={`Download ${file.title}`}
                      className="btn-secondary rounded-lg border border-slate-200 bg-white p-2 text-slate-600"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFile(file)}
                        title="Delete file"
                        aria-label={`Delete ${file.title}`}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Drag overlay */}
      {dragOver && canManage && (
        <div className="animate-fade-in pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/20 p-6">
          <div className="animate-pop-in rounded-3xl border-2 border-dashed border-indigo-400 bg-white/95 px-10 py-12 text-center shadow-2xl">
            <UploadCloud className="mx-auto h-12 w-12 text-indigo-500" />
            <p className="mt-3 text-lg font-bold text-slate-900">Drop to upload</p>
            <p className="text-sm text-slate-600">
              Into {breadcrumb.length ? breadcrumb[breadcrumb.length - 1].name : subject.short_code}. Folders keep their structure.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
