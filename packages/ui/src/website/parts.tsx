import { MENU_PAGES, shortNames, type MenuPage, type PublicCourseListItem, type PublicNotice, type TeamPhoto, type WebsiteContent } from "@lms/shared";
import type { ComponentType, ReactNode } from "react";
import { Icon, Mark } from "./art.tsx";
import { coversFor } from "./covers.tsx";
import { PhoneMenu } from "./PhoneMenu.tsx";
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

/** Pages with nothing to show do not exist for visitors (REQ-LND-016, 020). */
export function hasPage(content: WebsiteContent, page: MenuPage): boolean {
  switch (page) {
    case "services":
      return content.sections.some((section) => section.type === "services" && !section.hidden && section.items.length > 0);
    case "team":
      return content.team.members.length > 0;
    case "about":
      return content.about !== "";
    case "contact":
      return hasContact(content);
    case "courses":
    case "notices":
      return true;
  }
}

/** Home, and the links that are switched on and lead to a page with something to show. */
const pages = (content: WebsiteContent): [string, string][] => [
  ["/", t.home],
  ...MENU_PAGES.filter((page) => content.menu[page] && hasPage(content, page)).map((page): [string, string] => [`/${page}`, t[page]]),
];

function PageLinks({ content, Link, label }: { content: WebsiteContent; Link: WebsiteLink; label: string }) {
  return (
    <nav aria-label={label}>
      <ul>{pages(content).map(([href, text]) => <li key={href}><Link href={href}>{text}</Link></li>)}</ul>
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
          <a className="btn btn-quiet wide-only" href={loginUrl}>{t.login}</a>
          <a className="btn btn-primary" href={registerUrl}>{t.register}</a>
        </div>
        <PhoneMenu>
          <PageLinks content={content} Link={Link} label={t.mainNav} />
          <a className="btn" href={loginUrl}>{t.login}</a>
        </PhoneMenu>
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
  const { covers, credits } = coversFor(courses);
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

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((word) => [...word].at(0) ?? "").join("").toUpperCase();

/** The photo of a member, or the first letters of the name. The name stands next to it, so it has no text of its own. */
export function TeamFace({ member, photos }: { member: { name: string; photo: string }; photos: readonly TeamPhoto[] }) {
  const photo = photos.find(({ id }) => id === member.photo);
  return <span className="initials" aria-hidden="true">{photo ? <img src={photo.url} alt="" /> : initials(member.name)}</span>;
}

/** The team page (REQ-LND-020). `emptyText` is for the preview only. */
export function Team({ content, photos, emptyText }: { content: WebsiteContent; photos: readonly TeamPhoto[]; emptyText?: string }) {
  const { text, members } = content.team;
  return (
    <div className="wrap page" data-part="team">
      <div className="page-head">
        <h1>{t.teamTitle}</h1>
        {text ? <p className="lead plain">{text}</p> : null}
      </div>
      {members.length > 0 ? (
        <ul className="team">
          {members.map((member, i) => (
            <li key={i} className="card">
              <TeamFace member={member} photos={photos} />
              <div>
                <h2>{member.name}</h2>
                {member.role ? <p className="role">{member.role}</p> : null}
              </div>
              {member.text ? <p className="muted">{member.text}</p> : null}
            </li>
          ))}
        </ul>
      ) : emptyText ? <p className="empty">{emptyText}</p> : null}
    </div>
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
