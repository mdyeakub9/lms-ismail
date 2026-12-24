import { z } from "zod";
import { UuidSchema } from "./admin.js";
import { multiLine, singleLine } from "./text.js";

// Request and response shapes for the public website and its management
// (REQ-API-030 to 032, REQ-ADM-030 to 031, REQ-LND-008 to 014). Plain text
// only: it is never rendered as HTML.

export const WEBSITE_TEXT_LIMITS = {
  siteName: 60,
  heroTitle: 120,
  heroSubtitle: 300,
  heroButton: 40,
  about: 5000,
  contactPhone: 30,
  contactAddress: 300,
  seoTitle: 70,
  seoDescription: 160,
  noticeTitle: 150,
  noticeBody: 5000,
} as const;

const L = WEBSITE_TEXT_LIMITS;

export const WebsiteContentSchema = z.strictObject({
  siteName: singleLine(1, L.siteName),
  heroTitle: singleLine(1, L.heroTitle),
  heroSubtitle: singleLine(0, L.heroSubtitle),
  heroButton: singleLine(1, L.heroButton),
  about: multiLine(L.about),
  contactEmail: z.union([z.literal(""), z.string().trim().max(254).pipe(z.email())]),
  /** Digits, spaces and + ( ) - only, so it is safe in a "tel:" link. */
  contactPhone: z.union([z.literal(""), z.string().trim().max(L.contactPhone).regex(/^\+?[0-9][0-9 ()-]{3,}$/)]),
  contactAddress: multiLine(L.contactAddress),
  seoTitle: singleLine(1, L.seoTitle),
  seoDescription: singleLine(0, L.seoDescription),
});
export type WebsiteContent = z.infer<typeof WebsiteContentSchema>;

/** Neutral texts shown until an admin publishes their own (REQ-LND-008). */
export const DEFAULT_WEBSITE_CONTENT: WebsiteContent = {
  siteName: "LMS",
  heroTitle: "Learn at your own pace",
  heroSubtitle: "Video courses in clear steps, made by our instructors.",
  heroButton: "Create your account",
  about: "",
  contactEmail: "",
  contactPhone: "",
  contactAddress: "",
  seoTitle: "LMS - online courses",
  seoDescription: "Video courses in clear steps, made by our instructors.",
};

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

export interface AdminWebsiteResponse {
  version: number;
  draft: WebsiteContent;
  published: WebsiteContent | null;
  unpublishedChanges: boolean;
  updatedAt: string | null;
  publishedAt: string | null;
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
  summary: string;
  instructorName: string;
  lessonCount: number;
}

/** What a visitor may know about a course: titles only, never videos or notes (REQ-API-032). */
export interface PublicCourse extends PublicCourseListItem {
  description: string;
  /** In the currency's smallest unit; null = not set, 0 = free (REQ-API-040). */
  priceMinor: number | null;
  currency: string;
  sections: { title: string; lessons: { title: string }[] }[];
}
