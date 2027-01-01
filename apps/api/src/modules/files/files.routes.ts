import { Router } from "express";
import { z } from "zod";
import { handler, publicAccess, route } from "../../lib/access.js";
import { HttpError } from "../../lib/errors.js";
import type { AuthContext } from "../auth/index.js";

const notFound = () => new HttpError(404, "not_found");

const ParamsSchema = z.strictObject({ folder: z.string().max(20), name: z.string().max(60) });
const QuerySchema = z.strictObject({ expires: z.string().regex(/^\d{13}$/), signature: z.string().regex(/^[0-9a-f]{64}$/) });

// Uploaded pictures (REQ-API-070). Mounted at /files. No login: an <img> cannot
// send one. The signature in the link is the permission, and only answers that
// already checked who is asking give out links.
export function createFilesRouter(ctx: AuthContext): Router {
  const router = Router();

  route(router, "get", "/:folder/:name", publicAccess, handler(async (req, res) => {
    const params = ParamsSchema.safeParse(req.params);
    const query = QuerySchema.safeParse(req.query);
    // A wrong link and a missing picture get the same answer.
    if (!params.success || !query.success || !ctx.files) throw notFound();
    const picture = await ctx.files.open(`${params.data.folder}/${params.data.name}`, query.data.expires, query.data.signature);
    if (!picture) throw notFound();
    res
      .set({
        "Content-Type": "image/webp",
        "Cache-Control": "private, max-age=1800, immutable",
        // The portals and the website are other addresses of the same site; other sites stay blocked.
        "Cross-Origin-Resource-Policy": "same-site",
      })
      .send(picture);
  }));

  return router;
}
