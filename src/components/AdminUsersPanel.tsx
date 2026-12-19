"use client";

import { useState } from "react";
import { UserPlus, Pencil, Trash2, ShieldCheck, Loader2, X } from "lucide-react";
import type { CampusOneProfile, UserRole } from "@/lib/types";

interface AdminUsersPanelProps {
  initialUsers: CampusOneProfile[];
  currentAdminId: string;
}

export default function AdminUsersPanel({
  initialUsers,
  currentAdminId,
}: AdminUsersPanelProps) {
  const [users, setUsers] = useState<CampusOneProfile[]>(initialUsers);
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<CampusOneProfile | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("student");
  const [isRepoAdmin, setIsRepoAdmin] = useState(false);
  const [canPostCommunity, setCanPostCommunity] = useState(false);
  const [rollNumber, setRollNumber] = useState("");
  const [department, setDepartment] = useState("Information Technology");
  const [academicYear, setAcademicYear] = useState("Second Year (SY)");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  function openCreate() {
    setEditingUser(null);
    setFullName("");
    setEmail("");
    setPassword("");
    setRole("student");
    setIsRepoAdmin(false);
    setCanPostCommunity(false);
    setRollNumber("");
    setDepartment("Information Technology");
    setAcademicYear("Second Year (SY)");
    setError(null);
    setShowForm(true);
  }

  function openEdit(user: CampusOneProfile) {
    setEditingUser(user);
    setFullName(user.full_name);
    setEmail(user.email);
    setPassword("");
    setRole(user.role);
    setIsRepoAdmin(user.is_repo_admin);
    setCanPostCommunity(Boolean(user.can_post_community));
    setRollNumber(user.roll_number || "");
    setDepartment(user.department);
    setAcademicYear(user.academic_year);
    setError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    setSubmitting(true);

    try {
      if (editingUser) {
        const res = await fetch(`/api/admin/users/${editingUser.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: fullName,
            role,
            is_repo_admin: role === "super_admin" ? true : isRepoAdmin,
            can_post_community: role === "student" ? canPostCommunity : false,
            roll_number: rollNumber || null,
            department,
            academic_year: academicYear,
            ...(password.trim() ? { password } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Failed to update user.");
          return;
        }
        setUsers((prev) =>
          prev.map((u) => (u.id === editingUser.id ? data.user : u))
        );
        setStatusMsg(`Updated account for ${data.user.full_name}.`);
        setShowForm(false);
      } else {
        const res = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: fullName,
            email,
            password,
            role,
            is_repo_admin: role === "super_admin" ? true : isRepoAdmin,
            can_post_community: role === "student" ? canPostCommunity : false,
            roll_number: rollNumber || null,
            department,
            academic_year: academicYear,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Failed to create user.");
          return;
        }
        setUsers((prev) => [...prev, data.user]);
        setStatusMsg(`Created account for ${data.user.full_name}.`);
        setShowForm(false);
      }
    } catch {
      setError("Network error while saving user.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(user: CampusOneProfile) {
    if (
      !window.confirm(
        `Delete account for ${user.full_name} (${user.email})? This cannot be undone.`
      )
    ) {
      return;
    }

    setError(null);
    setStatusMsg(null);
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not delete user.");
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== user.id));
    setStatusMsg(`Deleted account for ${user.full_name}.`);
  }

  return (
    <section className="card-surface rounded-xl p-6 shadow-xs">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            User & Role Management
          </h2>
          <p className="text-xs text-slate-500">
            Add, edit, or remove Student, Faculty, Super Admin, and Repository Admin permissions.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg btn-primary px-3.5 py-2 text-xs font-medium text-white"
        >
          <UserPlus className="h-4 w-4" />
          <span>Add User</span>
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
              {editingUser ? `Edit User: ${editingUser.full_name}` : "Create New User"}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded p-1 text-slate-500 hover:bg-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Patil"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Email Address
              </label>
              <input
                type="email"
                required
                disabled={Boolean(editingUser)}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@dbatu.ac.in"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                {editingUser ? "Reset Password (optional)" : "Initial Password"}
              </label>
              <input
                type="password"
                required={!editingUser}
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editingUser ? "Leave blank to keep current" : "Minimum 6 characters"}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => {
                  const nextRole = e.target.value as UserRole;
                  setRole(nextRole);
                  if (nextRole === "student") setAcademicYear("Second Year (SY)");
                  if (nextRole === "faculty") setAcademicYear("Faculty");
                  if (nextRole === "super_admin") {
                    setAcademicYear("Administration");
                    setIsRepoAdmin(true);
                  }
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Roll Number / ID (optional)
              </label>
              <input
                type="text"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. 2330331245001"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Academic Year / Designation
              </label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {role !== "super_admin" && (
            <label className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isRepoAdmin}
                onChange={(e) => setIsRepoAdmin(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-700"
              />
              <span>
                Grant Repository Admin permission (upload files, manage folders and subjects in the Academic Repository, and manage Question Papers)
              </span>
            </label>
          )}

          {role === "student" && (
            <label className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={canPostCommunity}
                onChange={(e) => setCanPostCommunity(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-700"
              />
              <span>Grant Community permission (post notices and PDFs in the Community section only)</span>
            </label>
          )}

          {error && (
            <p className="mt-3 text-xs font-medium text-red-700">{error}</p>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg btn-primary px-4 py-2 text-xs font-medium text-white disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{editingUser ? "Save Changes" : "Create User"}</span>
            </button>
          </div>
        </form>
      )}

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-indigo-100 text-xs font-bold uppercase tracking-wider text-indigo-700">
              <th className="py-2.5 pr-4">Name</th>
              <th className="py-2.5 pr-4">Email</th>
              <th className="py-2.5 pr-4">Role</th>
              <th className="py-2.5 pr-4">Roll / Year</th>
              <th className="py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id} className="transition-colors duration-200 hover:bg-indigo-50/60">
                <td className="py-3 pr-4 font-medium text-slate-900">
                  {u.full_name}
                </td>
                <td className="py-3 pr-4 text-xs text-slate-600">{u.email}</td>
                <td className="py-3 pr-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {u.role === "super_admin"
                        ? "Super Admin"
                        : u.role === "faculty"
                          ? "Faculty"
                          : "Student"}
                    </span>
                    {u.can_post_community && u.role === "student" && (
                      <span className="inline-flex items-center gap-1 rounded bg-fuchsia-50 px-2 py-0.5 text-[11px] font-medium text-fuchsia-800">
                        Community
                      </span>
                    )}
                    {u.is_repo_admin && u.role !== "super_admin" && (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                        <ShieldCheck className="h-3 w-3" />
                        Repo Admin
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-3 pr-4 text-xs text-slate-600">
                  {u.roll_number ? `${u.roll_number} · ` : ""}
                  {u.academic_year}
                </td>
                <td className="py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      title="Edit user"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {u.id !== currentAdminId && (
                      <button
                        type="button"
                        onClick={() => handleDelete(u)}
                        className="rounded-md border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        title="Delete user"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
