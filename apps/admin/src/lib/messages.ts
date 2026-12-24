import type { CourseStatus } from "@lms/shared";
import { ApiError } from "./api.js";

// Short, user-facing texts for API error codes. The API's answers are generic
// on purpose (REQ-API-009), so these never say more than the server did.
const TEXTS: Record<string, string> = {
  invalid_credentials: "Email or password is wrong, or this account cannot log in here.",
  invalid_code: "That code is not right. Check the time on your phone and try again.",
  weak_password: "This password is too weak. Use at least 10 characters that are not easy to guess.",
  invalid_token: "This link is not valid any more. Ask for a new one.",
  too_many_requests: "Too many tries. Please wait a few minutes and try again.",
  email_taken: "An account with this email already exists.",
  not_invited: "This person has already set a password.",
  not_found: "Not found, or you are not allowed to see it.",
  forbidden: "You are not allowed to do this.",
  unauthorized: "Your login has ended. Please log in again.",
  invalid_input: "Some of the information is not valid. Please check it.",
  invalid_status: "The course's status changed in the meantime. The page was reloaded.",
};

export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return TEXTS.too_many_requests ?? "";
    return Object.hasOwn(TEXTS, error.code) ? (TEXTS[error.code] ?? "") : "Something went wrong. Please try again.";
  }
  return "Cannot reach the server. Check your connection and try again.";
}

// Course review screens (REQ-ADM-021, 022). New screens keep all their text
// here (REQ-GLB-009).
export const courseText = {
  nav: "Courses",
  title: "Courses",
  searchPlaceholder: "Search course title",
  search: "Search",
  allStatuses: "All statuses",
  status: {
    IN_REVIEW: "Waiting for review",
    DRAFT: "Draft",
    CHANGES_REQUESTED: "Sent back",
    PUBLISHED: "Published",
    UNPUBLISHED: "Unpublished",
  } satisfies Record<CourseStatus, string>,
  colTitle: "Title",
  colInstructor: "Instructor",
  colStatus: "Status",
  colLessons: "Lessons",
  colChanged: "Last change",
  none: "No courses found.",
  count: (n: number) => (n === 1 ? "1 course" : `${n} courses`),
  previous: "Previous",
  next: "Next",
  page: (page: number, pages: number) => `Page ${page} of ${pages}`,
  back: "← Courses",
  byInstructor: "Instructor",
  lastChange: "Last change",
  lessons: "Lessons",
  summary: "Summary",
  description: "Description",
  empty: "Not given.",
  reviewReason: "Last reason given",
  contentTitle: "Sections and lessons",
  noSections: "No sections.",
  noLessons: "No lessons in this section.",
  noVideo: "No video",
  preview: "Preview",
  hidePreview: "Hide preview",
  readOnly: "Admins can read a course but not change its content. Only the instructor can.",
  approve: "Approve and publish",
  confirmApprove: "Publish this course? It will be marked ready for students.",
  approved: "Approved. The course is published.",
  sendBack: "Send back",
  sendBackTitle: "Send this course back to the instructor",
  sentBack: "Sent back. The instructor sees your reason.",
  unpublish: "Unpublish",
  unpublishTitle: "Unpublish this course",
  unpublished: "Unpublished. The instructor sees your reason.",
  reason: "Reason (shown to the instructor, kept in the audit log)",
  reasonHint: "Up to 500 characters.",
  confirm: "Confirm",
  cancel: "Cancel",
  dashboardTitle: "Courses",
  dashboardInReview: "Waiting for review",
  dashboardPublished: "Published",
};
