import type { AdminNotice } from "@lms/shared";
import { Badge } from "@lms/ui";
import { noticeText as t } from "../lib/messages.js";

export function NoticeBadge({ notice }: { notice: AdminNotice }) {
  return notice.publishedAt ? <Badge tone="ok">{t.published}</Badge> : <Badge tone="neutral">{t.draft}</Badge>;
}
