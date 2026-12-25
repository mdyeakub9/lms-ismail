import type { ButtonTarget, PublicCourseListItem, PublicNotice, SectionOf, WebsiteSection } from "@lms/shared";
import type { ReactNode } from "react";
import { Icon } from "./art.tsx";
import { websiteLabels as t } from "./labels.ts";
import { ContactList, CourseGrid, NoticeList, hasContact, type WebsiteFrame } from "./parts.tsx";
import { TourPictureView } from "./pictures.tsx";
import { ReviewVideo } from "./ReviewVideo.tsx";

// The home page, section by section (REQ-LND-016).

export type SectionsProps = WebsiteFrame & {
  courses: PublicCourseListItem[];
  notices: PublicNotice[];
  /** Preview only: videos do not play. */
  still?: boolean;
  /** Preview only: shown instead of leaving out a section that has nothing to show yet. */
  emptyText?: (section: WebsiteSection) => string;
};

type ButtonData = { label: string; target: ButtonTarget };

function SectionButton({ button, frame, className }: { button: ButtonData; frame: WebsiteFrame; className: string }) {
  if (!button.label) return null;
  if (button.target === "register" || button.target === "login") {
    return <a className={className} href={button.target === "login" ? frame.loginUrl : frame.registerUrl}>{button.label}</a>;
  }
  const { Link } = frame;
  return <Link className={className} href={`/${button.target}`}>{button.label}</Link>;
}

function Banner({ section, frame }: { section: SectionOf<"banner">; frame: WebsiteFrame }) {
  const photo = section.layout === "photo";
  return (
    <section className={photo ? "hero hero-photo" : `hero bg-${section.background}`} data-part={section.id}>
      <div className="wrap hero-text">
        {section.badge ? <p className="hero-badge">{section.badge}</p> : null}
        <h1>{section.title}</h1>
        {section.subtitle ? <p className="lead">{section.subtitle}</p> : null}
        <div className="actions">
          <SectionButton button={section.button} frame={frame} className="btn btn-primary" />
          <SectionButton button={section.secondButton} frame={frame} className="btn" />
        </div>
      </div>
      {photo ? <div className="hero-picture" role="img" aria-label={t.photoOf} /> : null}
    </section>
  );
}

const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);

/** The line under the title. */
const intro = (section: WebsiteSection) => (section.type === "subjects" || section.type === "tour" || section.type === "videos" || section.type === "cta" ? section.text : "");

/** The inside of every section but the banner; null when there is nothing to show. */
function body(section: Exclude<WebsiteSection, { type: "banner" }>, props: SectionsProps): ReactNode {
  const { content, courses, notices, Link, VideoPicture, still = false } = props;
  switch (section.type) {
    case "courses":
      return courses.length > 0 ? <CourseGrid courses={courses.slice(0, section.count)} Link={Link} /> : null;
    case "notices":
      return notices.length > 0 ? <NoticeList notices={notices.slice(0, section.count)} Link={Link} /> : null;
    case "about":
      return content.about ? (
        <div className="prose">
          <p className="plain clamp-long">{content.about}</p>
          <p><Link href="/about">{t.readMore}</Link></p>
        </div>
      ) : null;
    case "contact":
      return hasContact(content) ? <ContactList content={content} /> : null;
    case "text":
      return section.text || section.button.label ? (
        <div className="prose">
          {section.text ? <p className="plain">{section.text}</p> : null}
          <SectionButton button={section.button} frame={props} className="btn btn-primary" />
        </div>
      ) : null;
    case "subjects":
      return section.items.length > 0 ? (
        <ul className="subjects">
          {section.items.map((group, i) => (
            <li key={i} className="card">
              <h3>{group.title}</h3>
              <ul>
                {lines(group.subjects).map((subject, n) => <li key={n}><Icon name="check" /><span>{subject}</span></li>)}
              </ul>
            </li>
          ))}
        </ul>
      ) : null;
    case "tour":
      return section.items.length > 0 ? (
        <ul className="tour">
          {section.items.map((item, i) => (
            <li key={i} className="card">
              <div className="tour-text">
                <h3>{item.title}</h3>
                {item.text ? <p className="muted">{item.text}</p> : null}
              </div>
              <TourPictureView name={item.picture} />
            </li>
          ))}
        </ul>
      ) : null;
    case "features":
      return section.items.length > 0 ? (
        <ul className="features">
          {section.items.map((item, i) => (
            <li key={i}>
              <span className="feature-icon"><Icon name={item.icon} /></span>
              <h3>{item.title}</h3>
              {item.text ? <p>{item.text}</p> : null}
            </li>
          ))}
        </ul>
      ) : null;
    case "steps":
      return section.items.length > 0 ? (
        <ol className="steps">
          {section.items.map((item, i) => (
            <li key={i}>
              <h3>{item.title}</h3>
              {item.text ? <p>{item.text}</p> : null}
            </li>
          ))}
        </ol>
      ) : null;
    case "stats":
      return section.items.length > 0 ? (
        <dl className="stats">
          {section.items.map((item, i) => <div key={i}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
        </dl>
      ) : null;
    case "testimonials":
      return section.items.length > 0 ? (
        <ul className="quotes">
          {section.items.map((item, i) => (
            <li key={i}>
              <figure className="card quote">
                <blockquote>{item.quote}</blockquote>
                <figcaption><strong>{item.name}</strong>{item.detail ? <span>{item.detail}</span> : null}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      ) : null;
    case "videos":
      return section.items.length > 0 ? (
        <ul className="videos">
          {section.items.map((item, i) => (
            <li key={i} className="card">
              <ReviewVideo videoId={item.video} name={item.name} still={still}><VideoPicture videoId={item.video} /></ReviewVideo>
              <p><strong>{item.name}</strong>{item.detail ? <span className="muted">{item.detail}</span> : null}</p>
            </li>
          ))}
        </ul>
      ) : null;
    case "faq":
      return section.items.length > 0 ? (
        <div className="faq">
          {section.items.map((item, i) => (
            <details key={i}>
              <summary>{item.question}</summary>
              <p className="plain">{item.answer}</p>
            </details>
          ))}
        </div>
      ) : null;
    case "cta":
      return section.button.label ? <SectionButton button={section.button} frame={props} className="btn btn-primary" /> : <></>;
  }
}

function Block({ section, props }: { section: Exclude<WebsiteSection, { type: "banner" }>; props: SectionsProps }) {
  const inside = body(section, props) ?? (props.emptyText ? <p className="empty">{props.emptyText(section)}</p> : null);
  if (!inside) return null;
  const { Link } = props;
  return (
    <section className={`block bg-${section.background} is-${section.type}`} data-part={section.id}>
      <div className="wrap">
        <div className="block-head">
          <h2>{section.title}</h2>
          {intro(section) ? <p className="lead">{intro(section)}</p> : null}
          {section.type === "courses" ? <Link href="/courses" className="more">{t.allCourses}</Link> : null}
          {section.type === "notices" ? <Link href="/notices" className="more">{t.allNotices}</Link> : null}
        </div>
        {inside}
      </div>
    </section>
  );
}

export function HomeSections(props: SectionsProps) {
  const shown = props.content.sections.filter((section) => !section.hidden);
  return (
    <>
      {/* Every page has one main heading, also without a banner. */}
      {shown.some((section) => section.type === "banner") ? null : <h1 className="sr-only">{props.content.siteName}</h1>}
      {shown.map((section) =>
        section.type === "banner" ? (
          <Banner key={section.id} section={section} frame={props} />
        ) : (
          <Block key={section.id} section={section} props={props} />
        ),
      )}
    </>
  );
}
