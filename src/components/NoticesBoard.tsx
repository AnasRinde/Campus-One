"use client";

import { useEffect, useState } from "react";
import { Bell, Pin, Plus, Pencil, Trash2, Loader2, X } from "lucide-react";
import { notifyPush } from "@/lib/push-client";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import type { CampusOneProfile, NoticeItem } from "@/lib/types";

interface NoticesBoardProps {
  initialNotices: NoticeItem[];
  profile: CampusOneProfile;
}

export default function NoticesBoard({
  initialNotices,
  profile,
}: NoticesBoardProps) {
  const [notices, setNotices] = useState<NoticeItem[]>(initialNotices);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<NoticeItem | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isImportant, setIsImportant] = useState(false);
  const [filterImportant, setFilterImportant] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canPublish =
    profile.role === "faculty" || profile.role === "super_admin";

  function canModify(notice: NoticeItem) {
    return (
      profile.role === "super_admin" ||
      (profile.role === "faculty" && notice.published_by === profile.id)
    );
  }

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel("campusone-notices-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "campusone_notices" },
        async () => {
          const { data } = await supabase
            .from("campusone_notices")
            .select("*")
            .order("is_important", { ascending: false })
            .order("created_at", { ascending: false });
          if (data) {
            setNotices(data as NoticeItem[]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  function openCreate() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setIsImportant(false);
    setError(null);
    setShowForm(true);
  }

  function openEdit(notice: NoticeItem) {
    setEditing(notice);
    setTitle(notice.title);
    setDescription(notice.description);
    setIsImportant(notice.is_important);
    setError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canPublish) return;
    setError(null);
    setSaving(true);

    try {
      const supabase = createBrowserSupabaseClient();
      if (editing) {
        const { data, error: err } = await supabase
          .from("campusone_notices")
          .update({
            title: title.trim(),
            description: description.trim(),
            is_important: isImportant,
          })
          .eq("id", editing.id)
          .select("*")
          .single();

        if (err) {
          setError(err.message);
          return;
        }
        setNotices((prev) =>
          prev
            .map((n) => (n.id === editing.id ? (data as NoticeItem) : n))
            .sort(
              (a, b) =>
                Number(b.is_important) - Number(a.is_important) ||
                new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            )
        );
        setShowForm(false);
      } else {
        const { data, error: err } = await supabase
          .from("campusone_notices")
          .insert({
            title: title.trim(),
            description: description.trim(),
            is_important: isImportant,
            published_by: profile.id,
            publisher_name: profile.full_name,
          })
          .select("*")
          .single();

        if (err) {
          setError(err.message);
          return;
        }
        notifyPush("notice", (data as NoticeItem).id);
        setNotices((prev) =>
          [data as NoticeItem, ...prev].sort(
            (a, b) =>
              Number(b.is_important) - Number(a.is_important) ||
              new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          )
        );
        setShowForm(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(notice: NoticeItem) {
    if (!window.confirm(`Delete notice "${notice.title}"?`)) return;
    setError(null);
    const supabase = createBrowserSupabaseClient();
    const { error: err } = await supabase
      .from("campusone_notices")
      .delete()
      .eq("id", notice.id);
    if (err) {
      setError(err.message);
      return;
    }
    setNotices((prev) => prev.filter((n) => n.id !== notice.id));
  }

  const visibleNotices = filterImportant
    ? notices.filter((n) => n.is_important)
    : notices;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 card-surface hero-banner rounded-2xl p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
        <div>
          <h1 className="text-gradient text-2xl font-extrabold tracking-tight">
            Notices & Announcements
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Official circulars, timetable changes, and academic announcements for SY IT.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setFilterImportant((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              filterImportant
                ? "border-amber-300 bg-amber-50 text-amber-900"
                : "border-slate-300 bg-white text-slate-700 btn-secondary"
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
            <span>{filterImportant ? "Important Only" : "All Notices"}</span>
          </button>

          {canPublish && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg btn-primary px-4 py-2 text-xs font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Publish Notice</span>
            </button>
          )}
        </div>
      </div>

      {error && !showForm && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {showForm && canPublish && (
        <form
          onSubmit={handleSubmit}
          className="card-surface rounded-xl p-6 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {editing ? "Edit Notice" : "Publish New Notice"}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Notice Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. SY IT Internal Assessment Schedule"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Description
              </label>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write clear instructions or details for students..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isImportant}
                onChange={(e) => setIsImportant(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-700"
              />
              <span>Mark as Important Notice (highlighted at top)</span>
            </label>

            {error && <p className="text-xs font-medium text-red-700">{error}</p>}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg btn-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editing ? "Update Notice" : "Publish Notice"}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {visibleNotices.length > 0 ? (
          visibleNotices.map((notice) => (
            <article
              key={notice.id}
              className={`rounded-xl border bg-white p-5 shadow-xs ${
                notice.is_important
                  ? "border-amber-300 bg-amber-50/30"
                  : "border-slate-200"
              }`}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {notice.is_important && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                        <Pin className="h-3 w-3" />
                        Important
                      </span>
                    )}
                    <h2 className="text-base font-semibold text-slate-900">
                      {notice.title}
                    </h2>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {notice.description}
                  </p>
                  <p className="pt-1 text-xs text-slate-500">
                    Published by <span className="font-medium">{notice.publisher_name}</span>{" "}
                    · {formatDate(notice.created_at)}
                  </p>
                </div>

                {canModify(notice) && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(notice)}
                      className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 btn-secondary hover:text-slate-900"
                      title="Edit notice"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(notice)}
                      className="rounded-lg border border-red-200 bg-white p-2 text-red-600 hover:bg-red-50"
                      title="Delete notice"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center">
            <Bell className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No notices published yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Notices published by faculty or administrators will appear here automatically.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
