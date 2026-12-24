import type { PublicCourseListItem, PublicNotice, WebsiteContent } from "@lms/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import { loginUrl, registerUrl } from "../lib/config";
import { formatDate, t } from "../lib/messages";
import { Cover, Icon, Mark } from "./art";

export const hasContact = (c: WebsiteContent) => Boolean(c.contactEmail || c.contactPhone || c.contactAddress);

/** Links to pages that have something to show (REQ-LND-012). */
function pages(content: WebsiteContent): [string, string][] {
  return [
    ["/courses", t.courses],
    ["/notices", t.notices],
    ...(content.about ? ([["/about", t.about]] as [string, string][]) : []),
    ...(hasContact(content) ? ([["/contact", t.contact]] as [string, string][]) : []),
  ];
}

function PageLinks({ content, label }: { content: WebsiteContent; label: string }) {
  return (
    <nav aria-label={label}>
      <ul>
        {pages(content).map(([href, text]) => (
          <li key={href}><Link href={href} prefetch={false}>{text}</Link></li>
        ))}
      </ul>
    </nav>
  );
}

export function Header({ content }: { content: WebsiteContent }) {
  return (
    <header className="site-header">
      <div className="wrap bar">
        <Link href="/" className="brand" prefetch={false}><Mark /><span>{content.siteName}</span></Link>
        <PageLinks content={content} label={t.mainNav} />
        <div className="account">
          <a className="btn btn-quiet" href={loginUrl()}>{t.login}</a>
          <a className="btn btn-primary" href={registerUrl()}>{t.register}</a>
        </div>
      </div>
    </header>
  );
}

export function Footer({ content }: { content: WebsiteContent }) {
  return (
    <footer className="site-footer">
      <div className="wrap bar">
        <div className="brand"><Mark /><span>{content.siteName}</span></div>
        <PageLinks content={content} label={t.footerNav} />
      </div>
    </footer>
  );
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

export function CourseGrid({ courses }: { courses: PublicCourseListItem[] }) {
  return (
    <ul className="grid">
      {courses.map((course) => (
        <li key={course.id} className="card course">
          <Cover id={course.id} />
          <div className="course-text">
            <h3><Link href={`/courses/${course.id}`} prefetch={false}>{course.title}</Link></h3>
            {course.summary ? <p className="clamp">{course.summary}</p> : null}
            <p className="muted small">{t.by(course.instructorName)} · {t.lessons(course.lessonCount)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function NoticeList({ notices }: { notices: PublicNotice[] }) {
  return (
    <ul className="notices">
      {notices.map((notice) => (
        <li key={notice.id}>
          <time className="muted" dateTime={notice.publishedAt}>{formatDate(notice.publishedAt)}</time>
          <div>
            <h3><Link href={`/notices/${notice.id}`} prefetch={false}>{notice.title}</Link></h3>
            <p className="clamp">{notice.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ContactList({ content }: { content: WebsiteContent }) {
  return (
    <dl className="contact">
      {content.contactEmail ? (
        <div><Icon name="mail" /><dt>{t.email}</dt><dd><a href={`mailto:${content.contactEmail}`}>{content.contactEmail}</a></dd></div>
      ) : null}
      {content.contactPhone ? (
        <div><Icon name="phone" /><dt>{t.phone}</dt><dd><a href={`tel:${content.contactPhone.replace(/[^+0-9]/g, "")}`}>{content.contactPhone}</a></dd></div>
      ) : null}
      {content.contactAddress ? (
        <div><Icon name="pin" /><dt>{t.address}</dt><dd className="plain">{content.contactAddress}</dd></div>
      ) : null}
    </dl>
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
