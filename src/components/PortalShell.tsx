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
  MessagesSquare,
} from "lucide-react";
import type { CampusOneProfile } from "@/lib/types";
import { getRoleHomePath, getRoleLabel } from "@/lib/auth-helpers";
import { disablePush } from "@/lib/push-client";
import LiveUpdates from "@/components/LiveUpdates";
import NotificationButton from "@/components/NotificationButton";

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
    { label: "Dashboard", href: dashboardHref, icon: LayoutDashboard, accent: "accent-indigo" },
    { label: "Notices", href: "/notices", icon: Bell, accent: "accent-rose" },
    { label: "Faculty Notes", href: "/faculty-notes", icon: FileText, accent: "accent-violet" },
    { label: "Academic Repository", href: "/repository", icon: BookOpen, accent: "accent-sky" },
    { label: "Question Papers", href: "/question-papers", icon: FileSpreadsheet, accent: "accent-amber" },
    { label: "Mini Tools", href: "/mini-tools", icon: Calculator, accent: "accent-emerald" },
    { label: "Community", href: "/community", icon: MessagesSquare, accent: "accent-teal" },
    { label: "Student Directory", href: "/directory", icon: Users, accent: "accent-sky" },
  ];

  async function handleLogout() {
    setSigningOut(true);
    try {
      // Stop this device receiving the next person's notifications on a shared computer.
      await disablePush().catch(() => undefined);
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const roleBadgeClass =
    profile.role === "super_admin"
      ? "bg-gradient-to-r from-rose-500 to-fuchsia-500 text-white"
      : profile.role === "faculty"
        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
        : "bg-indigo-50 text-indigo-700 border border-indigo-200";

  const initial = (profile.full_name || profile.email || "?").trim().charAt(0).toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white/85">
      <div>
        <div className="flex items-center gap-3 border-b border-indigo-100 px-5 py-4">
          <div className="brand-tile brand-pulse flex h-10 w-10 items-center justify-center rounded-xl">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-extrabold tracking-tight">
              <span className="text-gradient">CampusOne</span>
            </p>
            <p className="text-[11px] font-medium text-slate-500">DBATU · SY IT</p>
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
                aria-current={active ? "page" : undefined}
                className={`nav-link ${item.accent} flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-semibold ${
                  active ? "" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span className="nav-icon h-8 w-8 shrink-0 rounded-lg">
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-indigo-100 p-4">
        <div className="rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-pink-50/70 p-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-sm font-bold text-white shadow-md shadow-indigo-300/50">
              {initial}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {profile.full_name}
              </p>
              <p className="truncate text-xs text-slate-500">{profile.email}</p>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${roleBadgeClass}`}
            >
              {getRoleLabel(profile.role)}
            </span>
            {profile.is_repo_admin && profile.role !== "super_admin" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                <ShieldCheck className="h-3 w-3" />
                Repo Admin
              </span>
            )}
          </div>
        </div>

        <NotificationButton />

        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          className="btn-secondary mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" />
          <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      <LiveUpdates userId={profile.id} />
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 lg:border-r lg:border-indigo-100 lg:bg-white/85 lg:shadow-[8px_0_30px_-20px_rgba(79,70,229,0.35)]">
        {sidebarContent}
      </aside>

      {/* Mobile Topbar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-indigo-100 bg-white/90 px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="brand-tile flex h-9 w-9 items-center justify-center rounded-xl">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-extrabold">
              <span className="text-gradient">CampusOne</span>
            </p>
            <p className="text-[11px] font-medium text-slate-500">DBATU · SY IT</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="rounded-xl border border-indigo-100 bg-white p-2 text-indigo-700 shadow-xs hover:bg-indigo-50"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="animate-fade-in fixed inset-0 bg-indigo-950/30"
            onClick={() => setMobileOpen(false)}
          />
          <div className="animate-slide-in-left relative z-50 w-72 max-w-[85vw] border-r border-indigo-100 bg-white shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content (re-keyed per route so each page animates in) */}
      <div className="flex-1 lg:pl-64">
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div key={pathname} className="page-enter">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
