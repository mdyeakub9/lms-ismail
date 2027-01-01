// Public entry of the auth module. Other modules import only this file.
export { createAuthRouter } from "./auth.routes.js";
export { createRequireRoles, authOf, ALL_ROLES, type AuthInfo, type RequireRoles, type RoleOptions } from "./auth.middleware.js";
export { createSuperAdmin, saveInvitation, sendInvitation, sendSubjectsAdded, type AuthContext } from "./auth.service.js";
