import type { ManagedRole } from "@lms/shared";
import { text } from "../lib/messages.js";

/** The three people lists of the portal (REQ-ADM-015, 018). */
export const ROLE_PAGES = {
  students: { role: "STUDENT", title: text.nav.students, one: "student" },
  instructors: { role: "INSTRUCTOR", title: text.nav.instructors, one: "instructor" },
  admins: { role: "ADMIN", title: text.nav.admins, one: "admin" },
} as const satisfies Record<string, { role: ManagedRole; title: string; one: string }>;

export type RolePage = keyof typeof ROLE_PAGES;

export function isRolePage(value: string): value is RolePage {
  return Object.hasOwn(ROLE_PAGES, value);
}
