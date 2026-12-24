import type { AdminNotice, Page } from "@lms/shared";
import { Alert, Badge, Card, Icon, PageHeader, Pager } from "@lms/ui";
import { formatDate } from "../components/ui.js";
import { noticeText as t, text } from "../lib/messages.js";
import { Link, navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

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
  const { data, error } = useLoad(url, () => api.get<Page<AdminNotice>>(url));
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader
        title={t.title}
        count={data?.total}
        help={t.help}
        actions={<Link href="/notices/new" className="button primary"><Icon name="plus" size={18} />{t.add}</Link>}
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
                  <th scope="row"><Link href={`/notices/${notice.id}`} className="row-link">{notice.title}</Link></th>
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
    </>
  );
}
