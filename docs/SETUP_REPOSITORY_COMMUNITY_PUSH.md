# Setup: Academic Repository, Community, live updates and push notifications

Do these steps in order. Nothing here changes existing data.

## 1. Database (Supabase)

1. Open your Supabase project, then **SQL Editor, New query**.
2. Open `supabase/migrations/003_campusone_repository_community_push.sql` from this project, copy all of it, paste it in, and press **Run**.
3. You should see "Success. No rows returned". It is safe to run twice.

This creates the folders and files tables, the Community tables, the push tables, the two storage buckets
(`campusone-repository`, 50 MB per file, any type; `campusone-community`, PDFs up to 25 MB) and the permission rules.

**Check:** Storage, you should now see the buckets `campusone-repository` and `campusone-community`.

> Free plan note: Supabase's free plan caps a single file at 50 MB. If you ever upgrade you can raise it under
> Project Settings, Storage.

## 2. Install the new package and create notification keys (on your computer)

In the project folder:

```bash
npm install
npm run push:keys
```

`npm run push:keys` prints a **Public Key** and a **Private Key**. Keep that window open for the next step.
Never share the private key or put it in GitHub.

## 3. Add the keys to Vercel

Vercel, your project, **Settings, Environment Variables**. Add these three (tick Production, Preview and Development):

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | the Public Key |
| `VAPID_PRIVATE_KEY` | the Private Key |
| `VAPID_SUBJECT` | `mailto:` followed by your email, e.g. `mailto:you@gmail.com` |

Notifications also need `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`). You already use it for the admin
user page, so it should exist. Then **redeploy** (Deployments, the latest one, Redeploy).

For local testing, put the same three lines in `.env.local`.

## 4. Give people permissions (as Super Admin)

Admin dashboard, Users, **Edit** a person:

- Tick **Repository Admin** to let them add subjects, make folders and upload any file in the Academic Repository.
- Tick **Community permission** on a student to let them post notices and PDFs in Community only.

## 5. Try it

1. **Repository:** sign in as the Repository Admin, open Academic Repository, add a subject, open it, press
   **Upload files / Upload a folder / New folder**, or drag files straight onto the page.
2. **Live updates:** open the site on two devices (or two browsers) as different people. Publish a notice
   from one. The other shows a pop-up within a second or two without refreshing.
3. **Notifications outside the browser:** on the second device press **Enable notifications** in the sidebar and
   allow it. Close the tab, then publish a notice from the first device. A system notification appears.

## Android

Open the site in **Chrome**, press **Enable notifications**, allow it. You can also press **Install app**
(or Chrome menu, Add to Home screen) so CampusOne opens like an app. Notifications arrive even when Chrome is closed.
If they are delayed, turn off battery optimisation for Chrome.

## iPhone / iPad

Apple only allows web notifications for sites added to the Home Screen: Safari, Share, **Add to Home Screen**, then
open CampusOne from that icon and press **Enable notifications**.

## Good to know

- Signing out turns notifications off for that device, so a shared computer never shows the next person's alerts.
- People who never press Enable still get the live pop-ups while the site is open.
- Everyone except the person who posted receives the notification.
- Subjects, folders and Community items cannot be removed while something is still inside them
  (delete the contents first).
