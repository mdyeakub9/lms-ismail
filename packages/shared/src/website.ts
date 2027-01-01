import { z } from "zod";
import { UuidSchema } from "./admin.ts";
import { YouTubeVideoIdSchema } from "./courses.ts";
import { multiLine, singleLine } from "./text.ts";
import { WEBSITE_TEXT_LIMITS, WebsiteContentSchema, type WebsiteContent } from "./website-content.ts";

// Request and response shapes for the public website and its management
// (REQ-API-030 to 035, REQ-ADM-030 to 034, REQ-LND-008 to 018). Plain text
// only: it is never rendered as HTML.

const L = WEBSITE_TEXT_LIMITS;

// ---------------------------------------------------------------- requests

/** The version the change started from; 0 when nothing was saved yet. */
const version = z.number().int().min(0).max(2_000_000_000);

export const SaveWebsiteDraftRequestSchema = z.strictObject({ version, content: WebsiteContentSchema });
export type SaveWebsiteDraftRequest = z.infer<typeof SaveWebsiteDraftRequestSchema>;

export const PublishWebsiteRequestSchema = z.strictObject({ version });
export type PublishWebsiteRequest = z.infer<typeof PublishWebsiteRequestSchema>;

export const NoticeRequestSchema = z.strictObject({
  title: singleLine(1, L.noticeTitle),
  body: multiLine(L.noticeBody).refine((s) => s.length > 0),
});
export type NoticeRequest = z.infer<typeof NoticeRequestSchema>;

export const VideoIdParamsSchema = z.strictObject({ videoId: YouTubeVideoIdSchema });
export const NoticeIdParamsSchema = z.strictObject({ noticeId: UuidSchema });

const page = z.coerce.number().int().min(1).max(100_000).default(1);
const pageSize = (fallback: number) => z.coerce.number().int().min(1).max(100).default(fallback);

export const AdminNoticeListQuerySchema = z.strictObject({ page, pageSize: pageSize(25) });
export const PublicNoticeListQuerySchema = z.strictObject({ page, pageSize: pageSize(10) });
export type NoticeListQuery = z.infer<typeof AdminNoticeListQuerySchema>;

export const PublicCourseListQuerySchema = z.strictObject({
  q: z.string().trim().max(100).optional(),
  page,
  pageSize: pageSize(12),
});
export type PublicCourseListQuery = z.infer<typeof PublicCourseListQuerySchema>;

// ---------------------------------------------------------------- responses

/** A photo of a team member, with a signed link that works for 30 minutes at most (REQ-API-037). */
export interface TeamPhoto {
  id: string;
  url: string;
}

export interface AdminWebsiteResponse {
  version: number;
  draft: WebsiteContent;
  published: WebsiteContent | null;
  unpublishedChanges: boolean;
  updatedAt: string | null;
  publishedAt: string | null;
  /** Of the draft and the published team. */
  teamPhotos: TeamPhoto[];
}

export interface AdminNotice {
  id: string;
  title: string;
  body: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `content` is null until the first publish. */
export interface PublicWebsiteResponse {
  content: WebsiteContent | null;
  /** Of the published team. */
  teamPhotos: TeamPhoto[];
}

export interface PublicNotice {
  id: string;
  title: string;
  body: string;
  publishedAt: string;
}

export interface PublicCourseListItem {
  id: string;
  title: string;
  /** Short-lived link to the own cover picture; null when there is none (REQ-API-072). */
  coverUrl: string | null;
  summary: string;
  /** Names of the instructors of all subjects, each once. */
  instructorNames: string[];
  lessonCount: number;
}

/** What a visitor may know about a course: titles only, never videos or notes (REQ-API-032). */
export interface PublicCourse extends PublicCourseListItem {
  description: string;
  /** In the currency's smallest unit; null = not set, 0 = free (REQ-API-040). */
  priceMinor: number | null;
  currency: string;
  subjects: { name: string; instructorNames: string[]; sections: { title: string; lessons: { title: string }[] }[] }[];
}
