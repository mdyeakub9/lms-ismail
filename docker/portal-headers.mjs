// Prints the security headers of one portal as nginx "add_header" lines, so
// production sends exactly what apps/<portal>/security-headers.ts says
// (REQ-GLB-SEC-002, REQ-ADM-013, REQ-INS-009, REQ-STU-011).
// Usage: VITE_API_URL=https://api.example.com node docker/portal-headers.mjs student
const PORTALS = ["admin", "instructor", "student"];
const app = process.argv[2];
const apiUrl = process.env.VITE_API_URL;
// Empty until the file storage is set up (REQ-API-070).
const filesUrl = process.env.VITE_FILES_URL;
if (!PORTALS.includes(app)) throw new Error(`Portal must be one of: ${PORTALS.join(", ")}`);
if (!apiUrl) throw new Error("VITE_API_URL is required");

const { securityHeaders } = await import(`../apps/${app}/security-headers.ts`);
for (const [name, value] of Object.entries(securityHeaders(apiUrl, filesUrl))) {
  if (/["$\\\n]/.test(value)) throw new Error(`Header ${name} has a character nginx would change`);
  console.log(`add_header ${name} "${value}" always;`);
}
