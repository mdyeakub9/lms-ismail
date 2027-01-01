import "server-only";
import {
  DEFAULT_WEBSITE_CONTENT,
  UuidSchema,
  YouTubeVideoIdSchema,
  type Page,
  type PublicCourse,
  type PublicCourseListItem,
  type PublicNotice,
  type PublicWebsiteResponse,
  type TeamPhoto,
  type WebsiteContent,
} from "@lms/shared";
import { headers } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { apiUrl } from "./config";
import { memo } from "./memo";

// Reads the public API (REQ-API-032) on the server; the browser never calls it.
//
// What every visitor sees the same is kept for a minute. Everything else is
// asked per visit with the visitor's own address, so the API's rate limit
// counts that visitor and not this whole server.

const KEEP_MS = 60_000;
export const COURSES_PER_PAGE = 12;
export const NOTICES_PER_PAGE = 10;

class NotFoundError extends Error {}

async function ask(path: string, visitor?: Record<string, string>): Promise<Response> {
  const res = await fetch(`${apiUrl()}${path}`, {
    headers: { ...visitor },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (res.status === 404 || res.status === 400) throw new NotFoundError();
  if (!res.ok) throw new Error(`API answered ${res.status}`);
  return res;
}

const get = async <T>(path: string, visitor?: Record<string, string>): Promise<T> => (await (await ask(path, visitor)).json()) as T;

async function visitorAddress(): Promise<Record<string, string>> {
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded ? { "X-Forwarded-For": forwarded } : {};
}

const getForVisitor = async <T>(path: string): Promise<T> => get<T>(path, await visitorAddress());

/** The data, or "missing" (not found) or "unavailable" (the API cannot be reached). */
export type Result<T> = { ok: true; data: T } | { ok: false; reason: "missing" | "unavailable" };

async function result<T>(load: () => Promise<T>): Promise<Result<T>> {
  await connection(); // Never while the website is being built: there is no API then.
  try {
    return { ok: true, data: await load() };
  } catch (error) {
    if (error instanceof NotFoundError) return { ok: false, reason: "missing" };
    console.error("Public API request failed:", error instanceof Error ? error.message : "unknown error");
    return { ok: false, reason: "unavailable" };
  }
}

const websiteMemo = memo(() => get<PublicWebsiteResponse>("/public/website"), KEEP_MS);
const firstCourses = memo(() => get<Page<PublicCourseListItem>>(`/public/courses?pageSize=${COURSES_PER_PAGE}`), KEEP_MS);
const firstNotices = memo(() => get<Page<PublicNotice>>(`/public/notices?pageSize=${NOTICES_PER_PAGE}`), KEEP_MS);

/** Signed links to the photos of the published team (REQ-LND-020). */
export async function getTeamPhotos(): Promise<TeamPhoto[]> {
  const answer = await result(websiteMemo);
  return answer.ok ? answer.data.teamPhotos : [];
}

/** The published texts, or the built-in ones before the first publish (REQ-LND-008). */
export async function getContent(): Promise<WebsiteContent> {
  const answer = await result(websiteMemo);
  return (answer.ok && answer.data.content) || DEFAULT_WEBSITE_CONTENT;
}

export function listCourses(page = 1, q = ""): Promise<Result<Page<PublicCourseListItem>>> {
  if (page === 1 && q === "") return result(firstCourses);
  const query = new URLSearchParams({ page: String(page), pageSize: String(COURSES_PER_PAGE) });
  if (q) query.set("q", q);
  return result(() => getForVisitor(`/public/courses?${query}`));
}

export function listNotices(page = 1): Promise<Result<Page<PublicNotice>>> {
  if (page === 1) return result(firstNotices);
  return result(() => getForVisitor(`/public/notices?page=${page}&pageSize=${NOTICES_PER_PAGE}`));
}

async function one<T>(kind: "courses" | "notices", id: string): Promise<Result<T>> {
  if (!UuidSchema.safeParse(id).success) return { ok: false, reason: "missing" };
  return result(() => getForVisitor<T>(`/public/${kind}/${id}`));
}

// `cache`: the page and its metadata ask once per visit.
export const getCourse = cache((id: string) => one<PublicCourse>("courses", id));
export const getNotice = cache((id: string) => one<PublicNotice>("notices", id));

/** The picture of a review video on the published page, or null (REQ-LND-018). */
export async function getVideoPicture(id: string): Promise<ArrayBuffer | null> {
  if (!YouTubeVideoIdSchema.safeParse(id).success) return null;
  const answer = await result(async () => (await ask(`/public/website/videos/${id}/picture`, await visitorAddress())).arrayBuffer());
  return answer.ok ? answer.data : null;
}

/** Every published course or notice for the sitemap, 100 at a time, at most `MAX_PAGES` pages. */
const MAX_PAGES = 50;
async function allIds(kind: "courses" | "notices"): Promise<string[]> {
  const ids: string[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const part = await get<Page<{ id: string }>>(`/public/${kind}?page=${page}&pageSize=100`);
    ids.push(...part.items.map((item) => item.id));
    if (page * part.pageSize >= part.total) break;
  }
  return ids;
}
export const sitemapIds = memo(
  async () => ({ courses: await allIds("courses"), notices: await allIds("notices") }),
  10 * KEEP_MS,
);
