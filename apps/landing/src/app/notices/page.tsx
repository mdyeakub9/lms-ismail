import type { Metadata } from "next";
import { NoticeList } from "@lms/ui/website";
import { PageHead, PageLink, Pager, Unavailable } from "../../components/site";
import { listNotices } from "../../lib/api";
import { t } from "../../lib/messages";
import { listHref, pageOf } from "../../lib/query";

export const metadata: Metadata = { title: t.notices, description: t.noticesIntro };

// REQ-LND-011
export default async function NoticesPage({ searchParams }: PageProps<"/notices">) {
  const page = pageOf((await searchParams).page);
  const answer = await listNotices(page);
  if (!answer.ok) return <Unavailable />;
  const { items, total, pageSize } = answer.data;
  return (
    <div className="wrap page narrow">
      <PageHead title={t.notices} intro={t.noticesIntro} />
      {items.length > 0 ? <NoticeList notices={items} Link={PageLink} /> : <p className="empty">{t.noNotices}</p>}
      <Pager page={page} pages={Math.ceil(total / pageSize)} href={(n) => listHref("/notices", n)} />
    </div>
  );
}
