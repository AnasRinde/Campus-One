import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isPushConfigured, sendPushToEveryone } from "@/lib/push-server";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_AGE_MS = 10 * 60 * 1000;

interface KindConfig {
  table: string;
  owner: string;
  url: string;
  build: (row: Record<string, unknown>) => { title: string; body: string };
}

const clip = (v: unknown, n: number) => {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};

const KINDS: Record<string, KindConfig> = {
  notice: {
    table: "campusone_notices",
    owner: "published_by",
    url: "/notices",
    build: (r) => ({
      title: `${r.is_important ? "Important notice" : "New notice"}: ${clip(r.title, 80)}`,
      body: clip(r.description, 140) || `Published by ${clip(r.publisher_name, 60)}`,
    }),
  },
  community_notice: {
    table: "campusone_community_notices",
    owner: "posted_by",
    url: "/community",
    build: (r) => ({
      title: `Community: ${clip(r.title, 80)}`,
      body: clip(r.description, 140),
    }),
  },
  community_file: {
    table: "campusone_community_files",
    owner: "posted_by",
    url: "/community",
    build: (r) => ({
      title: `Community PDF: ${clip(r.title, 80)}`,
      body: `Shared by ${clip(r.poster_name, 60)}`,
    }),
  },
  faculty_note: {
    table: "campusone_faculty_notes",
    owner: "uploaded_by",
    url: "/faculty-notes",
    build: (r) => ({
      title: `New faculty notes: ${clip(r.title, 80)}`,
      body: `Uploaded by ${clip(r.uploader_name, 60)}`,
    }),
  },
  question_paper: {
    table: "campusone_question_papers",
    owner: "uploaded_by",
    url: "/question-papers",
    build: (r) => ({
      title: `New question paper: ${clip(r.title, 80)}`,
      body: `Uploaded by ${clip(r.uploader_name, 60)}`,
    }),
  },
};

export async function POST(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { kind?: string; id?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const kind = body.kind ? KINDS[body.kind] : undefined;
  if (!kind || !body.kind || !body.id || !UUID_RE.test(body.id)) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!isPushConfigured()) {
    return NextResponse.json({ ok: true, skipped: "push-not-configured" });
  }

  // Read the record as the caller: row-level security must let them see it,
  // and they must be the person who created it, very recently.
  const supabase = await createServerSupabaseClient();
  const { data: row } = await supabase
    .from(kind.table)
    .select("*")
    .eq("id", body.id)
    .maybeSingle();

  if (!row || row[kind.owner] !== profile.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const created = new Date(String(row.created_at)).getTime();
  if (!Number.isFinite(created) || Date.now() - created > MAX_AGE_MS) {
    return NextResponse.json({ error: "This item is too old to announce." }, { status: 410 });
  }

  try {
    const admin = createAdminSupabaseClient();

    // The primary key (kind, record_id) guarantees one announcement per item.
    const { error: logErr } = await admin
      .from("campusone_push_log")
      .insert({ kind: body.kind, record_id: body.id });
    if (logErr) {
      if (logErr.code === "23505") return NextResponse.json({ ok: true, skipped: "already-sent" });
      return NextResponse.json({ error: logErr.message }, { status: 500 });
    }

    const { title, body: text } = kind.build(row as Record<string, unknown>);
    try {
      const result = await sendPushToEveryone(
        { title, body: text, url: kind.url, tag: `${body.kind}-${body.id}` },
        profile.id
      );
      return NextResponse.json({ ok: true, ...result });
    } catch (err) {
      // Allow a retry if nothing could be sent at all.
      await admin
        .from("campusone_push_log")
        .delete()
        .eq("kind", body.kind)
        .eq("record_id", body.id);
      throw err;
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not send notifications." },
      { status: 500 }
    );
  }
}
