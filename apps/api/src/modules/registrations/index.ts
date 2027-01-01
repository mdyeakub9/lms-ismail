// Public entry of the registrations module (the Dakhil registration service). Other modules import only this file.
// Payments start and cancel a registration only through startRegistration and cancelRegistration (REQ-API-083).
export { createAdminRegistrationsRouter } from "./registrations.routes.js";
export { cancelRegistration, hasRegistration, latestRegistrationStatus, startRegistration } from "./registration.service.js";
export { getService } from "./settings.service.js";
