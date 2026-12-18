import type { Portal as SharedPortal } from "@lms/shared";
import type { Portal, Role } from "../../generated/prisma/enums.js";
import type { Env } from "../../config/env.js";

// REQ-GLB-001: each portal only lets in its own roles.
const PORTAL_ROLES: Record<Portal, readonly Role[]> = {
  ADMIN: ["SUPER_ADMIN", "ADMIN"],
  INSTRUCTOR: ["INSTRUCTOR"],
  STUDENT: ["STUDENT"],
};

export function toPortal(portal: SharedPortal): Portal {
  return portal.toUpperCase() as Portal;
}

export function roleAllowedInPortal(role: Role, portal: Portal): boolean {
  switch (portal) {
    case "ADMIN":
      return PORTAL_ROLES.ADMIN.includes(role);
    case "INSTRUCTOR":
      return PORTAL_ROLES.INSTRUCTOR.includes(role);
    case "STUDENT":
      return PORTAL_ROLES.STUDENT.includes(role);
  }
}

export function portalForRole(role: Role): Portal {
  if (role === "STUDENT") return "STUDENT";
  if (role === "INSTRUCTOR") return "INSTRUCTOR";
  return "ADMIN";
}

export function portalUrl(env: Env, portal: Portal): string {
  if (portal === "ADMIN") return env.ADMIN_PORTAL_URL;
  if (portal === "INSTRUCTOR") return env.INSTRUCTOR_PORTAL_URL;
  return env.STUDENT_PORTAL_URL;
}

/** Staff must use 2FA (REQ-API-012). */
export function twoFactorRequired(role: Role): boolean {
  return role !== "STUDENT";
}
