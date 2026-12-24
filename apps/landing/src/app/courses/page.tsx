import type { Metadata } from "next";
import { CourseGrid, Icon } from "@lms/ui/website";
import Link from "next/link";
import { PageHead, PageLink, Pager, Unavailable } from "../../components/site";
import { listCourses } from "../../lib/api";
import { t } from "../../lib/messages";
import { listHref, pageOf, searchOf } from "../../lib/query";

export const metadata: Metadata = { title: t.courses, description: t.coursesIntro };

// REQ-LND-009
export default async function CoursesPage({ searchParams }: PageProps<"/courses">) {
  const params = await searchParams;
  const [page, q] = [pageOf(params.page), searchOf(params.q)];
  const answer = await listCourses(page, q);
  if (!answer.ok) return <Unavailable />;
  const { items, total, pageSize } = answer.data;
  return (
    <div className="wrap page">
      <PageHead title={t.courses} intro={t.coursesIntro}>
        <form className="search" action="/courses" role="search">
          <label className="sr-only" htmlFor="q">{t.searchLabel}</label>
          <Icon name="search" />
          <input id="q" name="q" type="search" defaultValue={q} maxLength={100} placeholder={t.searchLabel} />
          <button className="btn btn-primary" type="submit">{t.search}</button>
        </form>
        {q ? <p>{t.results(total, q)} · <Link href="/courses" prefetch={false}>{t.clearSearch}</Link></p> : null}
      </PageHead>
      {items.length > 0 ? <CourseGrid courses={items} Link={PageLink} /> : <p className="empty">{q ? t.noResults : t.noCourses}</p>}
      <Pager page={page} pages={Math.ceil(total / pageSize)} href={(n) => listHref("/courses", n, q)} />
    </div>
  );
}
