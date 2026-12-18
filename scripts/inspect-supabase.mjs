import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

if (!url || !serviceKey || url.includes("YOUR_PROJECT_REF")) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY in .env.local or environment."
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const REQUIRED_TABLES = [
  "campusone_profiles",
  "campusone_subjects",
  "campusone_notices",
  "campusone_faculty_notes",
  "campusone_question_papers",
];

const REQUIRED_BUCKETS = [
  "campusone-faculty-notes",
  "campusone-question-papers",
];

async function main() {
  console.log("Inspecting existing Supabase project:", url);
  console.log("--- Checking CampusOne tables (non-destructive read) ---");

  for (const table of REQUIRED_TABLES) {
    const { count, error, status } = await supabase
      .from(table)
      .select("id", { count: "exact" })
      .limit(1);
    if (error || status >= 400) {
      console.log(
        `  [MISSING/ERROR] ${table} (HTTP ${status}): ${error?.message || "Not found"}`
      );
    } else {
      console.log(`  [OK] ${table} (rows: ${count ?? 0})`);
    }
  }

  console.log("--- Checking Storage buckets ---");
  const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
  if (bucketError) {
    console.log(`  [ERROR] Could not list buckets: ${bucketError.message}`);
  } else {
    const existingNames = new Set((buckets ?? []).map((b) => b.name));
    console.log(
      "  Existing buckets in project:",
      existingNames.size > 0 ? [...existingNames].join(", ") : "(none)"
    );
    for (const bucket of REQUIRED_BUCKETS) {
      console.log(
        `  ${existingNames.has(bucket) ? "[OK]" : "[MISSING]"} ${bucket}`
      );
    }
  }

  console.log("--- Checking existing auth users count ---");
  const { data: usersPage, error: usersErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 10,
  });
  if (usersErr) {
    console.log(`  [ERROR] Could not inspect auth users: ${usersErr.message}`);
  } else {
    console.log(
      `  Existing auth users (first page count): ${usersPage?.users?.length ?? 0}`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
