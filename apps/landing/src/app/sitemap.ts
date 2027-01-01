import type { MetadataRoute } from "next";
import { MENU_PAGES } from "@lms/shared";
import { hasPage } from "@lms/ui/website";
import { connection } from "next/server";
import { getContent, sitemapIds } from "../lib/api";
import { siteUrl } from "../lib/config";

// REQ-LND-014
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [content, ids] = await Promise.all([getContent(), sitemapIds().catch(() => ({ courses: [], notices: [] }))]);
  const paths = [
    "/",
    ...MENU_PAGES.filter((page) => hasPage(content, page)).map((page) => `/${page}`),
    ...ids.courses.map((id) => `/courses/${id}`),
    ...ids.notices.map((id) => `/notices/${id}`),
  ];
  return paths.map((path) => ({ url: `${siteUrl()}${path}` }));
}
