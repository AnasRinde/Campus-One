# CampusOne — DBATU Second-Year IT Academic Portal

Digital academic portal for Second-Year Information Technology students of Dr. Babasaheb Ambedkar Technological University (DBATU), Maharashtra.

## Stack
- **Next.js (App Router) + TypeScript + Tailwind CSS**
- **Supabase** (Authentication, PostgreSQL with Row Level Security, Realtime Notices, Private PDF Storage)

## 1. Environment Setup
Copy `.env.example` to `.env.local` and fill in your existing Supabase project credentials:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only, never exposed to client code)

## 2. Inspect Existing Supabase Schema (Non-Destructive)
Before applying migrations, inspect your existing project:
```bash
npm run db:inspect
```

## 3. Apply Database Migrations
All CampusOne tables use the `campusone_` prefix and private `campusone-*` storage buckets so existing tables and auth users remain untouched.
Run the SQL files in order inside the Supabase SQL Editor:
1. `supabase/migrations/001_campusone_schema.sql`
2. `supabase/migrations/002_campusone_rls_storage.sql`

## 4. Create Initial Super Admin
```bash
node scripts/create-super-admin.mjs admin@dbatu.ac.in YourStrongPassword "Department Super Admin"
```

## 5. Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.
