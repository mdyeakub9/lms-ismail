import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { hasContact } from "../components/site";
import { getContent, sitemapIds } from "../lib/api";
import { siteUrl } from "../lib/config";

// REQ-LND-014
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [content, ids] = await Promise.all([getContent(), sitemapIds().catch(() => ({ courses: [], notices: [] }))]);
  const paths = [
    "/",
    "/courses",
    "/notices",
    ...(content.about ? ["/about"] : []),
    ...(hasContact(content) ? ["/contact"] : []),
    ...ids.courses.map((id) => `/courses/${id}`),
    ...ids.notices.map((id) => `/notices/${id}`),
  ];
  return paths.map((path) => ({ url: `${siteUrl()}${path}` }));
}
