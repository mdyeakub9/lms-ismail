/**
 * Boundary rules: every app is separate. CI fails the PR when any rule breaks.
 * See docs/decisions/0001-monorepo-with-separate-apps.md.
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: "no-cross-app-imports",
      comment: "An app may never import code from another app. Share through packages/ instead.",
      severity: "error",
      from: { path: "^apps/([^/]+)/" },
      to: { path: "^apps/([^/]+)/", pathNot: "^apps/$1/" },
    },
    {
      name: "packages-never-import-apps",
      comment: "packages/ are shared building blocks and must not depend on any app.",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
    {
      name: "frontends-no-server-only-deps",
      comment: "Frontends talk to the API over HTTP only. No DB, Redis or server secrets in browser code.",
      severity: "error",
      from: { path: "^apps/(landing|admin|instructor|student)/" },
      to: {
        path: "(^|node_modules/)(@prisma|prisma|pg|postgres|ioredis|redis|bullmq|argon2|jsonwebtoken|express)(/|$)",
      },
    },
    {
      name: "shared-is-types-and-schemas-only",
      comment: "packages/shared holds types and Zod schemas only: no React, no Node built-ins, no I/O libraries.",
      severity: "error",
      from: { path: "^packages/shared/" },
      to: {
        pathNot: "^packages/shared/|node_modules/zod(/|$)",
      },
    },
    {
      name: "api-modules-only-through-index",
      comment: "An API module may use another module only through that module's index.ts.",
      severity: "error",
      from: { path: "^apps/api/src/modules/([^/]+)/" },
      to: {
        path: "^apps/api/src/modules/([^/]+)/",
        pathNot: ["^apps/api/src/modules/$1/", "^apps/api/src/modules/[^/]+/index\\.ts$"],
      },
    },
    {
      name: "api-outside-modules-only-through-index",
      comment: "Code outside src/modules (app.ts, server.ts) also uses modules only through index.ts.",
      severity: "error",
      from: { path: "^apps/api/src/(?!modules/)" },
      to: {
        path: "^apps/api/src/modules/[^/]+/",
        pathNot: "^apps/api/src/modules/[^/]+/index\\.ts$",
      },
    },
    {
      name: "no-unresolvable-imports",
      comment: "Every import must resolve to a declared dependency or a real file.",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    // Prisma's generated client is third-party output, not our code.
    exclude: { path: ["(^|/)(dist|\\.next|coverage)/", "next-env\\.d\\.ts$", "^apps/api/src/generated/"] },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      extensions: [".ts", ".tsx", ".js", ".mjs", ".cjs", ".json"],
    },
  },
};
