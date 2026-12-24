import "server-only";

// Addresses only, no secrets (REQ-LND-015). Read when used, so the build needs none of them.
function address(name: "API_URL" | "STUDENT_PORTAL_URL" | "SITE_URL", local: string): string {
  const value = process.env[name]?.trim();
  if (!value && process.env.NODE_ENV === "production") throw new Error(`Missing setting: ${name}`);
  return new URL(value || local).href.replace(/\/+$/, "");
}

export const apiUrl = () => address("API_URL", "http://localhost:4000");
export const siteUrl = () => address("SITE_URL", "http://localhost:3000");

const studentPortal = () => address("STUDENT_PORTAL_URL", "http://localhost:5175");
export const loginUrl = () => `${studentPortal()}/login`;
export const registerUrl = () => `${studentPortal()}/register`;
export const enrollUrl = (courseId: string) => `${studentPortal()}/courses/${encodeURIComponent(courseId)}`;
