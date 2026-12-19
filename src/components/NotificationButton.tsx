"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, BellRing, Download, Loader2, Smartphone } from "lucide-react";
import {
  VAPID_PUBLIC_KEY,
  disablePush,
  enablePush,
  getExistingSubscription,
  isIosNotInstalled,
  isPushSupported,
  registerServiceWorker,
} from "@/lib/push-client";

type State = "loading" | "unavailable" | "ios-install" | "off" | "on" | "blocked";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function NotificationButton() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);

  const refresh = useCallback(async () => {
    if (isIosNotInstalled()) return setState("ios-install");
    if (!isPushSupported() || !VAPID_PUBLIC_KEY) return setState("unavailable");
    if (Notification.permission === "denied") return setState("blocked");
    const sub = await getExistingSubscription();
    setState(sub && Notification.permission === "granted" ? "on" : "off");
  }, []);

  useEffect(() => {
    void registerServiceWorker();
    void refresh();
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallPromptEvent);
    };
    const onInstalled = () => setInstallEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [refresh]);

  async function toggle() {
    setBusy(true);
    setMessage(null);
    try {
      if (state === "on") {
        await disablePush();
      } else {
        const res = await enablePush();
        if (!res.ok) setMessage(res.error ?? "Could not turn on notifications.");
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice.catch(() => undefined);
    setInstallEvent(null);
  }

  if (state === "loading") return null;

  return (
    <div className="mt-3 space-y-2">
      {state === "ios-install" && (
        <p className="flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 p-2.5 text-[11px] leading-snug text-indigo-800">
          <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          To get notifications on iPhone, tap Share → “Add to Home Screen”, then open CampusOne from your home screen.
        </p>
      )}

      {(state === "off" || state === "on") && (
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
            state === "on"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
          } disabled:opacity-60`}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : state === "on" ? (
            <BellRing className="h-4 w-4" />
          ) : (
            <Bell className="h-4 w-4" />
          )}
          <span>{state === "on" ? "Notifications on" : "Enable notifications"}</span>
        </button>
      )}

      {state === "blocked" && (
        <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] leading-snug text-amber-900">
          <BellOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Notifications are blocked for this site. Allow them in your browser's site settings, then reload.
        </p>
      )}

      {installEvent && (
        <button
          type="button"
          onClick={install}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-700 transition-colors hover:bg-violet-100"
        >
          <Download className="h-4 w-4" />
          <span>Install app</span>
        </button>
      )}

      {message && <p role="alert" className="text-[11px] font-medium text-red-700">{message}</p>}
    </div>
  );
}
