"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  BookOpenCheck,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Mail,
  Lock,
} from "lucide-react";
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
  activeText: string;
}[] = [
  {
    role: "student",
    label: "Student",
    description: "Access notices, faculty notes, question papers, directory & calculators.",
    icon: GraduationCap,
    activeText: "text-indigo-700",
  },
  {
    role: "faculty",
    label: "Faculty",
    description: "Upload PDF notes, publish notices, and manage your academic uploads.",
    icon: BookOpenCheck,
    activeText: "text-emerald-700",
  },
  {
    role: "super_admin",
    label: "Super Admin",
    description: "Manage users, subjects, notices, notes, and question papers.",
    icon: ShieldCheck,
    activeText: "text-rose-700",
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

  const activeIndex = Math.max(
    0,
    ROLE_TABS.findIndex((t) => t.role === selectedRole)
  );

  return (
    <div className="gradient-ring w-full max-w-md">
      <div className="rounded-[calc(1.25rem-1.5px)] bg-white/95 p-6 sm:p-8">
        {!isSupabaseConfigured && (
          <div className="animate-pop-in mb-6 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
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
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Select Portal Role
          </p>
          <div className="relative mt-2 rounded-xl bg-indigo-50/80 p-1 ring-1 ring-indigo-100">
            {/* Sliding highlight */}
            <span
              aria-hidden="true"
              className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg bg-white shadow-md shadow-indigo-200/70 ring-1 ring-indigo-100 transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
              style={{ transform: `translateX(${activeIndex * 100}%)` }}
            />
            <div className="relative grid grid-cols-3 gap-0">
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
                    aria-pressed={active}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors duration-300 sm:text-sm ${
                      active
                        ? tab.activeText
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-transform duration-300 ${
                        active ? "scale-110" : ""
                      }`}
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <p
            key={selectedRole}
            className="animate-fade-in mt-2.5 min-h-8 text-xs leading-relaxed text-slate-600"
          >
            {activeTab.description}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-semibold text-slate-700"
            >
              University / Registered Email
            </label>
            <div className="group relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors duration-300 group-focus-within:text-indigo-600" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@dbatu.ac.in"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-semibold text-slate-700"
            >
              Password
            </label>
            <div className="group relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors duration-300 group-focus-within:text-indigo-600" />
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div
              key={error}
              role="alert"
              className="animate-shake flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white"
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
    </div>
  );
}
