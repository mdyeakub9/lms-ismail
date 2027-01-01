import { shortNames, type PublicCourseListItem, type PublicNotice, type WebsiteContent } from "@lms/shared";
import type { ComponentType, ReactNode } from "react";
import { Icon, Mark } from "./art.tsx";
import { coversFor } from "./covers.tsx";
import { formatDay, websiteLabels as t } from "./labels.ts";

// The parts of the public website that the Admin portal also shows in the
// builder's preview (REQ-LND-016, REQ-ADM-032). No data loading here.
// `data-part` names a part, so a click in the preview finds its settings.

/** The app's own link to a page of the website. */
export type WebsiteLink = ComponentType<{ href: string; className?: string; children: ReactNode }>;

/** What differs between the website and the preview. */
export type WebsiteFrame = {
  /** The picture of a review video, from the website's own address. */
  VideoPicture: ComponentType<{ videoId: string }>;
  content: WebsiteContent;
  Link: WebsiteLink;
  loginUrl: string;
  registerUrl: string;
};

export const hasContact = (c: WebsiteContent) => Boolean(c.contactEmail || c.contactPhone || c.contactAddress);

/** Links that are switched on and lead to a page with something to show. */
function pages({ menu, ...content }: WebsiteContent): [string, string][] {
  const all: [boolean, string, string][] = [
    [menu.courses, "/courses", t.courses],
    [menu.notices, "/notices", t.notices],
    [menu.about && content.about !== "", "/about", t.about],
    [menu.contact && hasContact({ menu, ...content }), "/contact", t.contact],
  ];
  return all.filter(([shown]) => shown).map(([, href, label]) => [href, label]);
}

function PageLinks({ content, Link, label }: { content: WebsiteContent; Link: WebsiteLink; label: string }) {
  const links = pages(content);
  return (
    <nav aria-label={label}>
      {links.length > 0 ? <ul>{links.map(([href, text]) => <li key={href}><Link href={href}>{text}</Link></li>)}</ul> : null}
    </nav>
  );
}

export function Header({ content, Link, loginUrl, registerUrl }: Omit<WebsiteFrame, "VideoPicture">) {
  return (
    <header className="site-header" data-part="header">
      <div className="wrap bar">
        <Link href="/" className="brand"><Mark /><span>{content.siteName}</span></Link>
        <PageLinks content={content} Link={Link} label={t.mainNav} />
        <div className="account">
          <a className="btn btn-quiet" href={loginUrl}>{t.login}</a>
          <a className="btn btn-primary" href={registerUrl}>{t.register}</a>
        </div>
      </div>
    </header>
  );
}

export function Footer({ content, Link }: Pick<WebsiteFrame, "content" | "Link">) {
  return (
    <footer className="site-footer" data-part="footer">
      <div className="wrap bar">
        <div className="footer-name">
          <div className="brand"><Mark /><span>{content.siteName}</span></div>
          {content.footerText ? <p>{content.footerText}</p> : null}
        </div>
        <PageLinks content={content} Link={Link} label={t.footerNav} />
      </div>
    </footer>
  );
}

export function CourseGrid({ courses, Link }: { courses: PublicCourseListItem[]; Link: WebsiteLink }) {
  const { covers, credits } = coversFor(courses.map((course) => course.id));
  return (
    <>
      <ul className="grid">
        {courses.map((course, i) => (
          <li key={course.id} className="card course">
            {covers.at(i)}
            <div className="course-text">
              <h3><Link href={`/courses/${course.id}`}>{course.title}</Link></h3>
              {course.summary ? <p className="clamp muted">{course.summary}</p> : null}
              <p className="course-facts"><span>{shortNames(course.instructorNames, t.moreNames)}</span><span>{t.lessons(course.lessonCount)}</span></p>
            </div>
          </li>
        ))}
      </ul>
      {credits}
    </>
  );
}

export function NoticeList({ notices, Link }: { notices: PublicNotice[]; Link: WebsiteLink }) {
  return (
    <ul className="notices">
      {notices.map((notice) => (
        <li key={notice.id}>
          <time className="muted" dateTime={notice.publishedAt}>{formatDay(notice.publishedAt)}</time>
          <div>
            <h3><Link href={`/notices/${notice.id}`}>{notice.title}</Link></h3>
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
