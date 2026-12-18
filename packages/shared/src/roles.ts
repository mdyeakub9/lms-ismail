import { z } from "zod";

/** Roles from docs/requirements/00-global.md (REQ-GLB-001). */
export const RoleSchema = z.enum(["SUPER_ADMIN", "ADMIN", "INSTRUCTOR", "STUDENT"]);
export type Role = z.infer<typeof RoleSchema>;
