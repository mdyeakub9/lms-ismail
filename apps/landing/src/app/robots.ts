import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { siteUrl } from "../lib/config";

// REQ-LND-014
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${siteUrl()}/sitemap.xml` };
}
