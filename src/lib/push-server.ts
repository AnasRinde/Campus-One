import webpush from "web-push";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export function isPushConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim() &&
      !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.includes("YOUR_")
  );
}

let configured = false;
function configure() {
  if (configured) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT?.trim() || "mailto:admin@example.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!.trim(),
    process.env.VAPID_PRIVATE_KEY!.trim()
  );
  configured = true;
}

/** Sends a push to every saved device except those belonging to `excludeUserId`. */
export async function sendPushToEveryone(
  payload: PushPayload,
  excludeUserId: string
): Promise<{ sent: number; removed: number; failed: number }> {
  configure();
  const admin = createAdminSupabaseClient();

  const { data: subs, error } = await admin
    .from("campusone_push_subscriptions")
    .select("id, endpoint, p256dh, auth, user_id")
    .neq("user_id", excludeUserId);
  if (error) throw new Error(error.message);

  const body = JSON.stringify(payload);
  const stale: string[] = [];
  let sent = 0;
  let failed = 0;

  const list = subs ?? [];
  const CHUNK = 25;
  for (let i = 0; i < list.length; i += CHUNK) {
    const batch = list.slice(i, i + CHUNK);
    const results = await Promise.allSettled(
      batch.map((s) =>
        webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
          { TTL: 60 * 60 * 24, urgency: "high" }
        )
      )
    );
    results.forEach((r, idx) => {
      if (r.status === "fulfilled") {
        sent++;
      } else {
        const code = (r.reason as { statusCode?: number })?.statusCode;
        // 404/410: the browser says this subscription no longer exists.
        if (code === 404 || code === 410) stale.push(batch[idx].id);
        else failed++;
      }
    });
  }

  if (stale.length > 0) {
    await admin.from("campusone_push_subscriptions").delete().in("id", stale);
  }
  return { sent, removed: stale.length, failed };
}
