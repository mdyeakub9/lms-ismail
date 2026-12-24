import type { AdminNotice, Page } from "@lms/shared";
import { Alert, Badge, Button, Card, PageHeader, Pager } from "@lms/ui";
import { useState } from "react";
import { formatDate } from "../components/ui.js";
import { noticeText as t, text } from "../lib/messages.js";
import { navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { NoticeModal } from "./NoticeModal.js";

const PAGE_SIZE = 25;

export function NoticeBadge({ notice }: { notice: AdminNotice }) {
  return notice.publishedAt ? <Badge tone="ok">{t.published}</Badge> : <Badge tone="neutral">{t.draft}</Badge>;
}

// REQ-ADM-031: every notice, newest first.
export function NoticesPage() {
  const { api } = useSession();
  const { query } = useLocation();
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);
  const url = `/admin/notices?page=${page}&pageSize=${PAGE_SIZE}`;
  const { data, error, reload } = useLoad(url, () => api.get<Page<AdminNotice>>(url));
  const [open, setOpen] = useState<AdminNotice | "new" | null>(null);
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader
        title={t.title}
        count={data?.total}
        help={t.help}
        actions={<Button className="primary" icon="plus" onClick={() => setOpen("new")}>{t.add}</Button>}
      />
      <Card flush>
        <Alert>{error}</Alert>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t.colTitle}</th>
                <th scope="col">{t.colStatus}</th>
                <th scope="col">{t.colPublished}</th>
                <th scope="col">{t.colCreated}</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((notice) => (
                <tr key={notice.id}>
                  <th scope="row"><button type="button" className="row-link" onClick={() => setOpen(notice)}>{notice.title}</button></th>
                  <td><NoticeBadge notice={notice} /></td>
                  <td className="nowrap muted">{notice.publishedAt ? formatDate(notice.publishedAt) : t.notPublished}</td>
                  <td className="nowrap muted">{formatDate(notice.createdAt)}</td>
                </tr>
              ))}
              {data && data.items.length === 0 ? <tr><td colSpan={4} className="empty">{t.none}</td></tr> : null}
            </tbody>
          </table>
        </div>
        <Pager
          page={page}
          pages={pages}
          label={text.common.page(page, pages)}
          previousLabel={text.common.newer}
          nextLabel={text.common.older}
          onPage={(next) => navigate(next > 1 ? `/notices?page=${next}` : "/notices")}
        />
      </Card>
      {open ? (
        <NoticeModal
          notice={open === "new" ? null : open}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            reload();
          }}
        />
      ) : null}
    </>
  );
}
