import Link from "next/link";
import type { ReactNode } from "react";
import { t } from "../lib/messages";

/** A link inside this website, for the shared parts in @lms/ui/website. */
export function PageLink(props: { href: string; className?: string; children: ReactNode }) {
  return <Link prefetch={false} {...props} />;
}

/** The picture of a review video, for the shared parts in @lms/ui/website. */
export function VideoPicture({ videoId }: { videoId: string }) {
  return <img src={`/review-pictures/${videoId}`} alt="" loading="lazy" />;
}

export function PageHead({ title, intro, children }: { title: string; intro?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <h1>{title}</h1>
      {intro ? <p className="muted">{intro}</p> : null}
      {children}
    </div>
  );
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label={t.pagination}>
      {page > 1 ? <Link className="btn" href={href(page - 1)} prefetch={false}>{t.previous}</Link> : <span />}
      <span className="muted">{t.page(page, pages)}</span>
      {page < pages ? <Link className="btn" href={href(page + 1)} prefetch={false}>{t.next}</Link> : <span />}
    </nav>
  );
}

export function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="wrap page message">
      <h1>{title}</h1>
      <p className="muted">{text}</p>
      <Link className="btn btn-primary" href="/" prefetch={false}>{t.goHome}</Link>
    </div>
  );
}

export const Unavailable = () => <Message title={t.unavailableTitle} text={t.unavailable} />;
