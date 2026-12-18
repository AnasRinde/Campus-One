"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, BookOpenCheck, ShieldCheck, AlertCircle, Loader2 } from "lucide-react";
import type { UserRole } from "@/lib/types";

interface LoginFormProps {
  isSupabaseConfigured: boolean;
  initialRole?: UserRole;
}

const ROLE_TABS: {
  role: UserRole;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    role: "student",
    label: "Student",
    description: "Access notices, faculty notes, question papers, directory & calculators.",
    icon: GraduationCap,
  },
  {
    role: "faculty",
    label: "Faculty",
    description: "Upload PDF notes, publish notices, and manage your academic uploads.",
    icon: BookOpenCheck,
  },
  {
    role: "super_admin",
    label: "Super Admin",
    description: "Manage users, subjects, notices, notes, and question papers.",
    icon: ShieldCheck,
  },
];

export default function LoginForm({
  isSupabaseConfigured,
  initialRole = "student",
}: LoginFormProps) {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTab = ROLE_TABS.find((t) => t.role === selectedRole) ?? ROLE_TABS[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured) {
      setError("Supabase environment variables are not configured yet.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          expectedRole: selectedRole,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed. Please check your credentials.");
        setLoading(false);
        return;
      }

      router.push(data.redirectTo || "/");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      {!isSupabaseConfigured && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-medium">Supabase configuration required</p>
              <p className="mt-1 text-xs text-amber-800">
                Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{" "}
                <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in{" "}
                <code className="font-mono">.env.local</code>, then apply the SQL
                migrations in <code className="font-mono">supabase/migrations/</code>.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Select Portal Role
        </p>
        <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
          {ROLE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = selectedRole === tab.role;
            return (
              <button
                key={tab.role}
                type="button"
                onClick={() => {
                  setSelectedRole(tab.role);
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
                  active
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 text-xs text-slate-600">{activeTab.description}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-slate-700"
          >
            University / Registered Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@dbatu.ac.in"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-800/15"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-slate-700"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-800/15"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1e3a8a] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#172e6e] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <span>Sign in as {activeTab.label}</span>
          )}
        </button>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
        Accounts are provisioned by your department Super Admin.
      </div>
    </div>
  );
}
