// Public entry of the auth module. Other modules import only this file.
export { createAuthRouter } from "./auth.routes.js";
export { createRequireRoles, authOf, ALL_ROLES, type AuthInfo, type RequireRoles, type RoleOptions } from "./auth.middleware.js";
export { createSuperAdmin, sendInvitation, type AuthContext } from "./auth.service.js";
