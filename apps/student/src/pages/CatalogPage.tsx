import type { CatalogItem, Page } from "@lms/shared";
import { Alert, Badge, Button, PhotoCredits, PageHeader, Skeleton, SearchInput } from "@lms/ui";
import type { FormEvent } from "react";
import { CourseCard } from "../components/CourseCard.js";
import { RegistrationCard } from "../components/RegistrationCard.js";
import { byLine } from "../lib/course.js";
import { ListPager } from "../components/ui.js";
import { text } from "../lib/messages.js";
import { navigate, pageOf, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 25;

// REQ-STU-013, 080: the Dakhil registration, then all published courses, basic details only.
export function CatalogPage() {
  const { api } = useSession();
  const { query } = useLocation();
  const page = pageOf(query);
  const q = (query.get("q") ?? "").slice(0, 100);

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q) params.set("q", q);
  const { data, error } = useLoad(params.toString(), () => api.get<Page<CatalogItem>>(`/student/courses?${params}`));

  const go = (nextQ: string, nextPage: number) => {
    const next = new URLSearchParams();
    if (nextQ) next.set("q", nextQ);
    if (nextPage > 1) next.set("page", String(nextPage));
    navigate(next.size ? `/catalog?${next}` : "/catalog");
  };

  const onSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    go(String(new FormData(event.currentTarget).get("q") ?? "").trim(), 1);
  };

  return (
    <>
      <PageHeader title={text.catalog.title} count={data?.total} help={text.catalog.help} />
      <RegistrationCard />
      <form className="search-form" role="search" onSubmit={onSearch}>
        <SearchInput key={q} label={text.catalog.search} name="q" maxLength={100} defaultValue={q} />
        <Button type="submit">{text.catalog.searchButton}</Button>
      </form>
      <Alert>{error}</Alert>
      {!data && !error ? <Skeleton label={text.common.loading} rows={4} /> : null}
      {data?.items.length === 0 ? <p className="muted">{text.catalog.empty}</p> : null}
      {data && data.items.length > 0 ? (
        <>
          <ul className="course-grid">
            {data.items.map((c) => (
              <CourseCard key={c.id} id={c.id} title={c.title} coverUrl={c.coverUrl} href={`/courses/${c.id}`}>
                <p className="muted">{[byLine(c.instructorNames), text.common.lessons(c.lessonCount)].filter(Boolean).join(" · ")}</p>
                {c.summary ? <p>{c.summary}</p> : null}
                {c.enrolled ? <Badge tone="ok">{text.catalog.enrolled}</Badge> : null}
              </CourseCard>
            ))}
          </ul>
          <PhotoCredits label={text.common.photos} seeds={data.items.filter((c) => !c.coverUrl).map((c) => c.id)} />
          <ListPager page={page} pageSize={PAGE_SIZE} total={data.total} onPage={(p) => go(q, p)} />
        </>
      ) : null}
    </>
  );
}
