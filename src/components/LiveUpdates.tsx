"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Megaphone, FileText, FileSpreadsheet, MessagesSquare, X } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface Toast {
  id: number;
  label: string;
  title: string;
  body: string;
  href: string;
  kind: "notice" | "community" | "note" | "paper";
}

type Row = Record<string, unknown>;

const SOURCES: {
  table: string;
  owner: string;
  kind: Toast["kind"];
  href: string;
  make: (r: Row) => { label: string; title: string; body: string };
}[] = [
  {
    table: "campusone_notices",
    owner: "published_by",
    kind: "notice",
    href: "/notices",
    make: (r) => ({
      label: r.is_important ? "Important notice" : "New notice",
      title: String(r.title ?? ""),
      body: String(r.description ?? ""),
    }),
  },
  {
    table: "campusone_community_notices",
    owner: "posted_by",
    kind: "community",
    href: "/community",
    make: (r) => ({ label: "Community notice", title: String(r.title ?? ""), body: String(r.description ?? "") }),
  },
  {
    table: "campusone_community_files",
    owner: "posted_by",
    kind: "community",
    href: "/community",
    make: (r) => ({ label: "Community PDF", title: String(r.title ?? ""), body: `Shared by ${r.poster_name ?? "a classmate"}` }),
  },
  {
    table: "campusone_faculty_notes",
    owner: "uploaded_by",
    kind: "note",
    href: "/faculty-notes",
    make: (r) => ({ label: "New faculty notes", title: String(r.title ?? ""), body: `Uploaded by ${r.uploader_name ?? "faculty"}` }),
  },
  {
    table: "campusone_question_papers",
    owner: "uploaded_by",
    kind: "paper",
    href: "/question-papers",
    make: (r) => ({ label: "New question paper", title: String(r.title ?? ""), body: `Uploaded by ${r.uploader_name ?? "faculty"}` }),
  },
];

const ICONS = {
  notice: Megaphone,
  community: MessagesSquare,
  note: FileText,
  paper: FileSpreadsheet,
} as const;

const COLORS = {
  notice: "from-rose-500 to-pink-500",
  community: "from-teal-500 to-sky-500",
  note: "from-violet-500 to-fuchsia-500",
  paper: "from-amber-500 to-orange-500",
} as const;

export default function LiveUpdates({ userId }: { userId: string }) {
  const router = useRouter();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    let channel = supabase.channel("campusone-live-toasts");

    for (const src of SOURCES) {
      channel = channel.on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: src.table },
        (payload) => {
          const row = payload.new as Row;
          // Always bring server-rendered pages (dashboards, lists) up to date.
          clearTimeout(refreshTimer.current);
          refreshTimer.current = setTimeout(() => router.refresh(), 600);

          // No toast for things you posted yourself.
          if (row[src.owner] === userId) return;

          const content = src.make(row);
          const id = nextId.current++;
          setToasts((prev) =>
            [...prev, { id, kind: src.kind, href: src.href, ...content }].slice(-4)
          );
          setTimeout(() => dismiss(id), 8000);
        }
      );
    }
    channel.subscribe();

    return () => {
      clearTimeout(refreshTimer.current);
      supabase.removeChannel(channel);
    };
  }, [userId, router, dismiss]);

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-3 top-3 z-[60] flex w-[min(24rem,calc(100vw-1.5rem))] flex-col gap-2 sm:right-5 sm:top-5"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon = ICONS[t.kind] ?? Bell;
        return (
          <div
            key={t.id}
            className="animate-pop-in pointer-events-auto overflow-hidden rounded-2xl border border-white/70 bg-white shadow-2xl shadow-indigo-300/40 ring-1 ring-indigo-100"
          >
            <div className="flex items-start gap-3 p-3.5">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${COLORS[t.kind]} text-white shadow-md`}>
                <Icon className="h-4 w-4" />
              </span>
              <button
                type="button"
                onClick={() => {
                  dismiss(t.id);
                  router.push(t.href);
                }}
                className="min-w-0 flex-1 text-left"
              >
                <span className="block text-[11px] font-bold uppercase tracking-wide text-indigo-600">{t.label}</span>
                <span className="mt-0.5 block truncate text-sm font-bold text-slate-900">{t.title}</span>
                {t.body && <span className="mt-0.5 line-clamp-2 block text-xs text-slate-600">{t.body}</span>}
              </button>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
