"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Bell,
  FileText,
  BookOpen,
  FileSpreadsheet,
  Calculator,
  Users,
  LogOut,
  Menu,
  X,
  Building2,
  ShieldCheck,
} from "lucide-react";
import type { CampusOneProfile } from "@/lib/types";
import { getRoleHomePath, getRoleLabel } from "@/lib/auth-helpers";

interface PortalShellProps {
  profile: CampusOneProfile;
  children: React.ReactNode;
}

export default function PortalShell({ profile, children }: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const dashboardHref = getRoleHomePath(profile.role);

  const navItems = [
    { label: "Dashboard", href: dashboardHref, icon: LayoutDashboard },
    { label: "Notices", href: "/notices", icon: Bell },
    { label: "Faculty Notes", href: "/faculty-notes", icon: FileText },
    { label: "Academic Repository", href: "/repository", icon: BookOpen },
    { label: "Question Papers", href: "/question-papers", icon: FileSpreadsheet },
    { label: "Mini Tools", href: "/mini-tools", icon: Calculator },
    { label: "Student Directory", href: "/directory", icon: Users },
  ];

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const roleBadgeClass =
    profile.role === "super_admin"
      ? "bg-slate-900 text-white"
      : profile.role === "faculty"
        ? "bg-blue-50 text-[#1e3a8a] border border-blue-200"
        : "bg-slate-100 text-slate-700 border border-slate-200";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1e3a8a] text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-slate-900">
              CampusOne
            </p>
            <p className="text-[11px] text-slate-500">DBATU · SY IT</p>
          </div>
        </div>

        <nav className="space-y-1 px-3 py-4" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-50 text-[#1e3a8a]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 p-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold text-slate-900">
              {profile.full_name}
            </p>
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-500">{profile.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${roleBadgeClass}`}
            >
              {getRoleLabel(profile.role)}
            </span>
            {profile.is_repo_admin && profile.role !== "super_admin" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                <ShieldCheck className="h-3 w-3" />
                Repo Admin
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" />
          <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f7f9] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 lg:border-r lg:border-slate-200 lg:bg-white">
        {sidebarContent}
      </aside>

      {/* Mobile Topbar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1e3a8a] text-white">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">CampusOne</p>
            <p className="text-[11px] text-slate-500">DBATU · SY IT</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-lg">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64">
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
