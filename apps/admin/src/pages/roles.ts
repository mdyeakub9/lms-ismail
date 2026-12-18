import type { ManagedRole } from "@lms/shared";

/** The three people lists of the portal (REQ-ADM-015, 018). */
export const ROLE_PAGES = {
  students: { role: "STUDENT", title: "Students", one: "student" },
  instructors: { role: "INSTRUCTOR", title: "Instructors", one: "instructor" },
  admins: { role: "ADMIN", title: "Admins", one: "admin" },
} as const satisfies Record<string, { role: ManagedRole; title: string; one: string }>;

export type RolePage = keyof typeof ROLE_PAGES;

export function isRolePage(value: string): value is RolePage {
  return Object.hasOwn(ROLE_PAGES, value);
}
