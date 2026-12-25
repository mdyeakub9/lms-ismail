import type { TourPicture } from "@lms/shared";
import { Icon } from "./art.tsx";
import { websiteLabels } from "./labels.ts";

// Small pictures of the Student portal's own screens for the "tour" section
// (REQ-LND-017). They are drawn with HTML, so they stay sharp and follow the
// colour theme. Decoration only: the text beside them says the same.

const t = websiteLabels.picture;
/** The place of the lesson that comes next in the example. */
const NOW = 2;

function Bar({ value }: { value: number }) {
  // SVG, because the website's CSP allows no inline style for the width.
  return (
    <svg className="pic-bar" width="100%" height="7" aria-hidden="true">
      <rect width="100%" height="7" rx="3.5" fill="var(--track)" />
      <rect width={`${value}%`} height="7" rx="3.5" fill="var(--brand)" />
    </svg>
  );
}

function Video() {
  return <div className="pic-video">{t.board}<span><Icon name="play" /></span></div>;
}

function Lessons() {
  return (
    <ol className="pic-lessons">
      {t.lessons.map((lesson, i) => (
        <li key={lesson} className={i < NOW ? "is-done" : i === NOW ? "is-now" : ""}>
          <span className="pic-dot">{i < NOW ? <Icon name="check" /> : i + 1}</span>
          <span>{lesson}</span>
          {i <= NOW ? <small>{i < NOW ? t.watched : t.now}</small> : null}
        </li>
      ))}
    </ol>
  );
}

const PICTURES: Record<TourPicture, () => React.ReactNode> = {
  lesson: () => (
    <div className="pic pic-lesson">
      <div className="pic-main">
        <Video />
        <div className="pic-title"><small>{t.chapter}</small><strong>{t.lessons.at(NOW)}</strong></div>
      </div>
      <div className="pic-side">
        <strong>{t.course}</strong>
        <Bar value={40} />
        <Lessons />
      </div>
    </div>
  ),
  progress: () => (
    <ul className="pic pic-progress">
      {t.subjects.map(([subject, value]) => (
        <li key={subject}><strong>{subject}</strong><span>{t.percent(value)}</span><Bar value={value} /></li>
      ))}
    </ul>
  ),
  payment: () => (
    <div className="pic pic-payment">
      <strong>{t.pay}</strong>
      <span className="pic-field">{t.method}</span>
      <small>{t.transaction}</small>
      <span className="pic-field">{t.transactionValue}</span>
      <span className="btn btn-primary">{t.send}</span>
      <div className="pic-toast"><Icon name="check" /><span><strong>{t.confirmed}</strong><small>{t.opened}</small></span></div>
    </div>
  ),
  phone: () => (
    <div className="pic pic-phone">
      <Video />
      <div className="pic-title"><small>{t.course}</small><strong>{t.lessons.at(NOW)}</strong></div>
      <Bar value={40} />
      <span className="btn btn-primary">{t.resume}</span>
      <Lessons />
    </div>
  ),
};

export function TourPictureView({ name }: { name: TourPicture }) {
  return <div className={`tour-picture is-${name}`} aria-hidden="true">{PICTURES[name]()}</div>;
}
