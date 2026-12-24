// Public entry of the courses module (course builder and admin review). Other modules import only this file.
export { createAdminCoursesRouter, createInstructorCoursesRouter } from "./courses.routes.js";
export { courseCounts } from "./admin.service.js";
export { createPublicCoursesRouter } from "./public.routes.js";
