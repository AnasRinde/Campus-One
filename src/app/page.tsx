import { redirect } from "next/navigation";
import { getCurrentProfile, getRoleHomePath } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const profile = await getCurrentProfile();
  if (profile) {
    redirect(getRoleHomePath(profile.role));
  }
  redirect("/login");
}
