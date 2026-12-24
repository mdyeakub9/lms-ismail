import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Unavailable } from "../../../components/site";
import { getNotice } from "../../../lib/api";
import { formatDate, t } from "../../../lib/messages";
import { excerpt } from "../../../lib/query";

export async function generateMetadata({ params }: PageProps<"/notices/[id]">): Promise<Metadata> {
  const notice = await getNotice((await params).id);
  return notice.ok ? { title: notice.data.title, description: excerpt(notice.data.body) } : {};
}

// REQ-LND-011
export default async function NoticePage({ params }: PageProps<"/notices/[id]">) {
  const answer = await getNotice((await params).id);
  if (!answer.ok) {
    if (answer.reason === "missing") notFound();
    return <Unavailable />;
  }
  const notice = answer.data;
  return (
    <article className="wrap page narrow">
      <time className="muted" dateTime={notice.publishedAt}>{formatDate(notice.publishedAt)}</time>
      <h1>{notice.title}</h1>
      <p className="plain">{notice.body}</p>
      <Link href="/notices" prefetch={false}>{t.allNotices}</Link>
    </article>
  );
}
