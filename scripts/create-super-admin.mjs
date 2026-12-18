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

const email = process.argv[2];
const password = process.argv[3];
const fullName = process.argv[4] || "CampusOne Super Admin";

if (!url || !serviceKey || url.includes("YOUR_PROJECT_REF")) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY."
  );
  process.exit(1);
}

if (!email || !password) {
  console.error(
    "Usage: node scripts/create-super-admin.mjs <email> <password> [fullName]"
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) throw listErr;

  let user = listData.users.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase()
  );

  if (!user) {
    const { data: created, error: createErr } =
      await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, app: "campusone" },
      });
    if (createErr) throw createErr;
    user = created.user;
    console.log("Created auth user:", user.email);
  } else {
    console.log("Auth user already exists, linking CampusOne profile:", user.email);
  }

  const { error: profileErr } = await supabase.from("campusone_profiles").upsert(
    {
      id: user.id,
      email: user.email,
      full_name: fullName,
      role: "super_admin",
      is_repo_admin: true,
      department: "Information Technology",
      academic_year: "Administration",
    },
    { onConflict: "id" }
  );

  if (profileErr) throw profileErr;
  console.log("Super Admin profile ready for:", user.email);
}

main().catch((err) => {
  console.error("Failed to create Super Admin:", err.message || err);
  process.exit(1);
});
