import Link from "next/link";
import { HeroArt } from "../components/art";
import { ContactList, CourseGrid, NoticeList, hasContact } from "../components/site";
import { getContent, listCourses, listNotices } from "../lib/api";
import { registerUrl } from "../lib/config";
import { t } from "../lib/messages";

// REQ-LND-008. A part without content is left out, also when the API cannot be reached.
export default async function HomePage() {
  const [content, courses, notices] = await Promise.all([getContent(), listCourses(), listNotices()]);
  const newest = courses.ok ? courses.data.items.slice(0, 6) : [];
  const latest = notices.ok ? notices.data.items.slice(0, 3) : [];
  return (
    <>
      <section className="hero">
        <div className="wrap hero-in">
          <div className="hero-text">
            <h1>{content.heroTitle}</h1>
            {content.heroSubtitle ? <p>{content.heroSubtitle}</p> : null}
            <div className="actions">
              <a className="btn btn-accent" href={registerUrl()}>{content.heroButton}</a>
              <Link className="btn btn-on-dark" href="/courses" prefetch={false}>{t.browse}</Link>
            </div>
          </div>
          <HeroArt />
        </div>
      </section>
      {newest.length > 0 ? (
        <section className="wrap block">
          <div className="block-head">
            <h2>{t.newestCourses}</h2>
            <Link href="/courses" prefetch={false}>{t.allCourses}</Link>
          </div>
          <CourseGrid courses={newest} />
        </section>
      ) : null}
      {latest.length > 0 ? (
        <section className="wrap block">
          <div className="block-head">
            <h2>{t.latestNotices}</h2>
            <Link href="/notices" prefetch={false}>{t.allNotices}</Link>
          </div>
          <NoticeList notices={latest} />
        </section>
      ) : null}
      {content.about || hasContact(content) ? (
        <section className="tint">
          <div className="wrap split">
            {content.about ? (
              <div>
                <h2>{t.aboutTitle(content.siteName)}</h2>
                <p className="plain clamp-long">{content.about}</p>
                <Link href="/about" prefetch={false}>{t.readMore}</Link>
              </div>
            ) : null}
            {hasContact(content) ? (
              <div>
                <h2>{t.contactTitle}</h2>
                <ContactList content={content} />
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
    </>
  );
}
