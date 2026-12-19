import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";

const ALLOWED_BUCKETS = new Set([
  "campusone-faculty-notes",
  "campusone-question-papers",
  "campusone-repository",
  "campusone-community",
]);

export async function GET(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const bucket = searchParams.get("bucket") || "";
  const filePath = searchParams.get("path") || "";
  const download = searchParams.get("download") === "1";
  const fileName = searchParams.get("name") || undefined;

  if (!ALLOWED_BUCKETS.has(bucket) || !filePath) {
    return NextResponse.json(
      { error: "Invalid bucket or file path." },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(filePath, 120, {
      download: download ? fileName || true : false,
    });

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: error?.message || "Could not generate file access URL." },
      { status: 404 }
    );
  }

  return NextResponse.json({ url: data.signedUrl });
}
