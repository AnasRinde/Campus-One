"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2, Loader2, X } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { SubjectItem } from "@/lib/types";

interface AdminSubjectsPanelProps {
  initialSubjects: SubjectItem[];
}

export default function AdminSubjectsPanel({
  initialSubjects,
}: AdminSubjectsPanelProps) {
  const [subjects, setSubjects] = useState<SubjectItem[]>(initialSubjects);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SubjectItem | null>(null);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [semesterLabel, setSemesterLabel] = useState("Second Year IT");
  const [defaultCredits, setDefaultCredits] = useState("");
  const [isComingSoon, setIsComingSoon] = useState(true);
  const [displayOrder, setDisplayOrder] = useState("10");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setName("");
    setCode("");
    setShortCode("");
    setSemesterLabel("Second Year IT");
    setDefaultCredits("");
    setIsComingSoon(true);
    setDisplayOrder(String(subjects.length + 1));
    setError(null);
    setShowForm(true);
  }

  function openEdit(subject: SubjectItem) {
    setEditing(subject);
    setName(subject.name);
    setCode(subject.code);
    setShortCode(subject.short_code);
    setSemesterLabel(subject.semester_label);
    setDefaultCredits(
      subject.default_credits !== null && subject.default_credits !== undefined
        ? String(subject.default_credits)
        : ""
    );
    setIsComingSoon(subject.is_coming_soon);
    setDisplayOrder(String(subject.display_order));
    setError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    setSaving(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const parsedCredits =
        defaultCredits.trim() === "" ? null : Number(defaultCredits);
      if (parsedCredits !== null && (!Number.isFinite(parsedCredits) || parsedCredits <= 0)) {
        setError("Credits must be blank or a positive number.");
        setSaving(false);
        return;
      }

      const payload = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        short_code: (shortCode.trim() || code.trim()).toUpperCase(),
        semester_label: semesterLabel.trim() || "Second Year IT",
        default_credits: parsedCredits,
        is_coming_soon: isComingSoon,
        display_order: Number(displayOrder) || 0,
      };

      if (editing) {
        const { data, error: err } = await supabase
          .from("campusone_subjects")
          .update(payload)
          .eq("id", editing.id)
          .select("*")
          .single();
        if (err) {
          setError(err.message);
          return;
        }
        setSubjects((prev) =>
          prev
            .map((s) => (s.id === editing.id ? (data as SubjectItem) : s))
            .sort((a, b) => a.display_order - b.display_order)
        );
        setStatusMsg(`Updated subject "${data.name}".`);
        setShowForm(false);
      } else {
        const { data, error: err } = await supabase
          .from("campusone_subjects")
          .insert(payload)
          .select("*")
          .single();
        if (err) {
          setError(err.message);
          return;
        }
        setSubjects((prev) =>
          [...prev, data as SubjectItem].sort(
            (a, b) => a.display_order - b.display_order
          )
        );
        setStatusMsg(`Added subject "${data.name}".`);
        setShowForm(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(subject: SubjectItem) {
    if (
      !window.confirm(
        `Remove subject "${subject.name}"? (Blocked if faculty notes or question papers are linked to it.)`
      )
    ) {
      return;
    }

    setError(null);
    setStatusMsg(null);
    const supabase = createBrowserSupabaseClient();
    const { error: err } = await supabase
      .from("campusone_subjects")
      .delete()
      .eq("id", subject.id);

    if (err) {
      setError(
        err.message.includes("violates foreign key")
          ? "Cannot delete a subject that still has uploaded notes or question papers."
          : err.message
      );
      return;
    }

    setSubjects((prev) => prev.filter((s) => s.id !== subject.id));
    setStatusMsg(`Removed subject "${subject.name}".`);
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Academic Repository Subjects
          </h2>
          <p className="text-xs text-slate-500">
            Manage Second-Year IT subjects shown in the Academic Repository, Notes, Question Papers, and SGPA Calculator.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Plus className="h-4 w-4" />
          <span>Add Subject</span>
        </button>
      </div>

      {statusMsg && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}
      {error && !showForm && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {editing ? `Edit Subject: ${editing.name}` : "Add Subject"}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded p-1 text-slate-500 hover:bg-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Subject Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Data Structures and Algorithms"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Subject Code (Unique)
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. DSA"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Short Label
              </label>
              <input
                type="text"
                required
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value)}
                placeholder="e.g. DSA"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Optional Official Credits
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={defaultCredits}
                onChange={(e) => setDefaultCredits(e.target.value)}
                placeholder="Leave blank if configurable"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Display Order
              </label>
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={isComingSoon}
                  onChange={(e) => setIsComingSoon(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#1e3a8a]"
                />
                <span>Show &ldquo;COMING SOON&rdquo; badge</span>
              </label>
            </div>
          </div>

          {error && (
            <p className="mt-3 text-xs font-medium text-red-700">{error}</p>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1e3a8a] px-4 py-2 text-xs font-medium text-white hover:bg-[#172e6e] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{editing ? "Save Subject" : "Add Subject"}</span>
            </button>
          </div>
        </form>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {subjects.map((subj) => (
          <div
            key={subj.id}
            className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#1e3a8a]">
                  {subj.short_code}
                </span>
                {subj.is_coming_soon && (
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                    COMING SOON
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-sm font-medium text-slate-900">
                {subj.name}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Order #{subj.display_order}
                {subj.default_credits ? ` · ${subj.default_credits} credits` : ""}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => openEdit(subj)}
                className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                title="Edit subject"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(subj)}
                className="rounded p-1 text-red-600 hover:bg-red-50"
                title="Delete subject"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
