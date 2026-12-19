import type { CampusOneProfile, UserRole } from "./types";

export function getRoleHomePath(role: UserRole): string {
  switch (role) {
    case "super_admin":
      return "/admin";
    case "faculty":
      return "/faculty";
    case "student":
    default:
      return "/student";
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case "super_admin":
      return "Super Admin";
    case "faculty":
      return "Faculty";
    case "student":
    default:
      return "Student";
  }
}

export function canManageQuestionPapers(
  profile: Pick<CampusOneProfile, "role" | "is_repo_admin">
): boolean {
  return profile.role === "super_admin" || profile.is_repo_admin === true;
}

export function canManageFacultyNotes(
  profile: Pick<CampusOneProfile, "role">
): boolean {
  return profile.role === "faculty" || profile.role === "super_admin";
}

export function canManageRepository(
  profile: Pick<CampusOneProfile, "role" | "is_repo_admin">
): boolean {
  return profile.role === "super_admin" || profile.is_repo_admin === true;
}

export function canPostCommunity(
  profile: Pick<CampusOneProfile, "role" | "can_post_community">
): boolean {
  return profile.role === "super_admin" || profile.can_post_community === true;
}
