import {
  BACKGROUNDS,
  BANNER_LAYOUTS,
  COURSE_COUNTS,
  FEATURE_ICONS,
  MAX_ITEMS,
  MAX_TEAM,
  MENU_PAGES,
  PATTERNS,
  THEMES,
  TOUR_PICTURES,
  WEBSITE_PHOTOS,
  WEBSITE_TEXT_LIMITS as L,
  YouTubeVideoIdSchema,
  type TeamPhoto,
  type WebsiteContent,
  type WebsiteSection,
} from "@lms/shared";
import { websiteText as t } from "../lib/messages.js";
import { ButtonFields, Check, Choice, Items, LongText, Select, Text } from "./fields.js";
import type { SitePart } from "./model.js";
import { PhotoField } from "./PhotoField.js";

// The settings of one part of the website (REQ-ADM-032).

type ContentProps = { content: WebsiteContent; onChange: (change: Partial<WebsiteContent>) => void };

function AboutField({ content, onChange }: ContentProps) {
  return <LongText label={t.fields.about} value={content.about} max={L.about} rows={8} onChange={(about) => onChange({ about })} />;
}

function ContactFields({ content, onChange }: ContentProps) {
  return (
    <>
      <p className="muted">{t.contactHelp}</p>
      <Text label={t.fields.contactEmail} type="email" value={content.contactEmail} max={254} hint="" onChange={(contactEmail) => onChange({ contactEmail })} />
      <Text label={t.fields.contactPhone} type="tel" value={content.contactPhone} max={L.contactPhone} hint={t.phoneHint} onChange={(contactPhone) => onChange({ contactPhone })} />
      <LongText label={t.fields.contactAddress} value={content.contactAddress} max={L.contactAddress} rows={3} onChange={(contactAddress) => onChange({ contactAddress })} />
    </>
  );
}

type PhotoProps = { photos: readonly TeamPhoto[]; onPhoto: (photo: TeamPhoto) => void };

export function SiteEditor({ part, content, onChange, photos: teamPhotos, onPhoto }: ContentProps & PhotoProps & { part: SitePart }) {
  switch (part) {
    case "colours":
      return (
        <fieldset className="themes">
          <legend>{t.fields.theme}</legend>
          {THEMES.map((theme) => (
            <label key={theme} className="theme">
              <input type="radio" name="theme" checked={content.theme === theme} onChange={() => onChange({ theme })} />
              <span className={`swatch swatch-${theme}`} aria-hidden="true" />
              {t.themes[theme]}
            </label>
          ))}
        </fieldset>
      );
    case "header":
      return (
        <>
          <Text label={t.fields.siteName} required value={content.siteName} max={L.siteName} onChange={(siteName) => onChange({ siteName })} />
          <fieldset className="group">
            <legend>{t.fields.menu}</legend>
            {MENU_PAGES.map((page) => (
              <Check
                key={page}
                label={t.targets[page]}
                checked={content.menu[page]}
                onChange={(shown) => onChange({ menu: { ...content.menu, [page]: shown } })}
              />
            ))}
            <p className="muted">{t.menuHelp}</p>
          </fieldset>
        </>
      );
    case "footer":
      return <LongText label={t.fields.footerText} value={content.footerText} max={L.footerText} rows={2} onChange={(footerText) => onChange({ footerText })} />;
    case "team":
      return (
        <>
          <p className="muted">{t.teamHelp}</p>
          <LongText label={t.fields.text} value={content.team.text} max={L.teamText} rows={3} onChange={(text) => onChange({ team: { ...content.team, text } })} />
          <Items items={content.team.members} max={MAX_TEAM} name={t.teamMember} empty={{ name: "", role: "", text: "", photo: "" }} onChange={(members) => onChange({ team: { ...content.team, members } })}>
            {(member, set) => (
              <>
                <Text label={t.fields.name} required value={member.name} max={L.name} onChange={(name) => set({ ...member, name })} />
                <PhotoField value={member.photo} photos={teamPhotos} onUploaded={onPhoto} onChange={(photo) => set({ ...member, photo })} />
                <Text label={t.fields.role} value={member.role} max={L.name} hint={t.roleHint} onChange={(role) => set({ ...member, role })} />
                <LongText label={t.fields.text} rows={2} value={member.text} max={L.memberText} onChange={(text) => set({ ...member, text: text.replace(/\n/g, " ") })} />
              </>
            )}
          </Items>
        </>
      );
    case "info":
      return (
        <>
          <AboutField content={content} onChange={onChange} />
          <ContactFields content={content} onChange={onChange} />
        </>
      );
    case "search":
      return (
        <>
          <p className="muted">{t.searchHelp}</p>
          <Text label={t.fields.seoTitle} required value={content.seoTitle} max={L.seoTitle} onChange={(seoTitle) => onChange({ seoTitle })} />
          <LongText label={t.fields.seoDescription} value={content.seoDescription} max={L.seoDescription} rows={3} onChange={(seoDescription) => onChange({ seoDescription })} />
        </>
      );
  }
}

const backgrounds = BACKGROUNDS.map((value) => ({ value, label: t.backgrounds[value] }));
const pictures = TOUR_PICTURES.map((value) => ({ value, label: t.pictures[value] }));
const patterns = PATTERNS.map((value) => ({ value, label: t.patterns[value] }));
const photos = WEBSITE_PHOTOS.map((value) => ({ value, label: t.photos[value] }));
const icons = FEATURE_ICONS.map((value) => ({ value, label: t.icons[value] }));

/** The API keeps only the video ID; the admin sees a link again. */
const asLink = (video: string) => (YouTubeVideoIdSchema.safeParse(video).success ? `https://youtu.be/${video}` : video);

/** The fields that only this type of section has. */
function OwnFields({ section, onSection, content, onChange }: ContentProps & { section: WebsiteSection; onSection: (section: WebsiteSection) => void }) {
  const f = t.fields;
  switch (section.type) {
    case "banner":
      return (
        <>
          <Text label={f.badge} value={section.badge} max={L.badge} hint={t.badgeHint} onChange={(badge) => onSection({ ...section, badge })} />
          <LongText label={f.subtitle} value={section.subtitle} max={L.subtitle} rows={3} onChange={(subtitle) => onSection({ ...section, subtitle: subtitle.replace(/\n/g, " ") })} />
          <Choice
            label={t.layout}
            value={section.layout}
            options={BANNER_LAYOUTS.map((value) => ({ value, label: t.layouts[value] }))}
            onChange={(layout) => onSection({ ...section, layout })}
          />
          {section.layout === "arches"
            ? section.photos.map((photo, i) => (
                <Select
                  key={i}
                  label={t.archPhoto(i + 1)}
                  value={photo}
                  options={photos}
                  onChange={(chosen) => {
                    const [left, middle, right] = section.photos;
                    onSection({ ...section, photos: [i === 0 ? chosen : left, i === 1 ? chosen : middle, i === 2 ? chosen : right] });
                  }}
                />
              ))
            : null}
          <ButtonFields title={t.firstButton} value={section.button} onChange={(button) => onSection({ ...section, button })} />
          <ButtonFields title={t.secondButton} value={section.secondButton} onChange={(secondButton) => onSection({ ...section, secondButton })} />
        </>
      );
    case "services":
      return (
        <>
          <Text label={f.text} value={section.text} max={L.subtitle} onChange={(text) => onSection({ ...section, text })} />
          <Items
            items={section.items}
            max={MAX_ITEMS.services}
            name={t.items.services}
            empty={{ photo: "books" as const, label: "", title: "", text: "", points: "", button: { label: "", target: "register" as const } }}
            onChange={(items) => onSection({ ...section, items })}
          >
            {(item, set) => (
              <>
                <Select label={f.photo} value={item.photo} options={photos} onChange={(photo) => set({ ...item, photo })} />
                <Text label={f.badge} value={item.label} max={L.badge} hint={t.badgeHint} onChange={(label) => set({ ...item, label })} />
                <Text label={f.title} required value={item.title} max={L.itemTitle} onChange={(title) => set({ ...item, title })} />
                <LongText label={f.text} rows={2} value={item.text} max={L.itemText} onChange={(text) => set({ ...item, text: text.replace(/\n/g, " ") })} />
                <LongText label={f.points} rows={3} value={item.points} max={L.points} onChange={(points) => set({ ...item, points })} />
                <ButtonFields title={t.button} value={item.button} onChange={(button) => set({ ...item, button })} />
              </>
            )}
          </Items>
          <fieldset className="group">
            <legend>{t.together}</legend>
            <Text label={f.title} value={section.together.title} max={L.itemTitle} hint={t.togetherHint} onChange={(title) => onSection({ ...section, together: { ...section.together, title } })} />
            <LongText label={f.text} rows={2} value={section.together.text} max={L.itemText} onChange={(text) => onSection({ ...section, together: { ...section.together, text: text.replace(/\n/g, " ") } })} />
            <ButtonFields title={t.button} value={section.together.button} onChange={(button) => onSection({ ...section, together: { ...section.together, button } })} />
          </fieldset>
        </>
      );
    case "subjects":
      return (
        <>
          <Text label={f.text} value={section.text} max={L.subtitle} onChange={(text) => onSection({ ...section, text })} />
          <Items items={section.items} max={MAX_ITEMS.subjects} name={t.items.subjects} empty={{ title: "", subjects: "" }} onChange={(items) => onSection({ ...section, items })}>
            {(item, set) => (
              <>
                <Text label={f.title} required value={item.title} max={L.itemTitle} onChange={(title) => set({ ...item, title })} />
                <LongText label={f.subjects} required rows={6} value={item.subjects} max={L.subjects} onChange={(subjects) => set({ ...item, subjects })} />
              </>
            )}
          </Items>
        </>
      );
    case "tour":
      return (
        <>
          <Text label={f.text} value={section.text} max={L.subtitle} onChange={(text) => onSection({ ...section, text })} />
          <Items items={section.items} max={MAX_ITEMS.tour} name={t.items.tour} empty={{ picture: "lesson" as const, title: "", text: "" }} onChange={(items) => onSection({ ...section, items })}>
            {(item, set) => (
              <>
                <Select label={f.picture} value={item.picture} options={pictures} onChange={(picture) => set({ ...item, picture })} />
                <Text label={f.title} required value={item.title} max={L.itemTitle} onChange={(title) => set({ ...item, title })} />
                <LongText label={f.text} rows={2} value={item.text} max={L.itemText} onChange={(text) => set({ ...item, text })} />
              </>
            )}
          </Items>
        </>
      );
    case "courses":
      return (
        <>
          <Select
            label={t.howManyCourses}
            value={section.count}
            options={COURSE_COUNTS.map((value) => ({ value, label: String(value) }))}
            onChange={(count) => onSection({ ...section, count })}
          />
          <p className="muted">{t.coursesHelp}</p>
        </>
      );
    case "notices":
      return (
        <>
          <Select
            label={t.howManyNotices}
            value={section.count}
            options={Array.from({ length: 10 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))}
            onChange={(count) => onSection({ ...section, count })}
          />
          <p className="muted">{t.noticesHelp}</p>
        </>
      );
    case "about":
      return <AboutField content={content} onChange={onChange} />;
    case "contact":
      return <ContactFields content={content} onChange={onChange} />;
    case "text":
      return (
        <>
          <LongText label={f.text} value={section.text} max={L.text} rows={8} onChange={(text) => onSection({ ...section, text })} />
          <ButtonFields title={t.button} value={section.button} onChange={(button) => onSection({ ...section, button })} />
        </>
      );
    case "features":
      return (
        <Items items={section.items} max={MAX_ITEMS.features} name={t.items.features} empty={{ icon: "star" as const, title: "", text: "" }} onChange={(items) => onSection({ ...section, items })}>
          {(item, set) => (
            <>
              <Select label={f.icon} value={item.icon} options={icons} onChange={(icon) => set({ ...item, icon })} />
              <Text label={f.title} required value={item.title} max={L.itemTitle} onChange={(title) => set({ ...item, title })} />
              <LongText label={f.text} rows={2} value={item.text} max={L.itemText} onChange={(text) => set({ ...item, text })} />
            </>
          )}
        </Items>
      );
    case "steps":
      return (
        <Items items={section.items} max={MAX_ITEMS.steps} name={t.items.steps} empty={{ title: "", text: "" }} onChange={(items) => onSection({ ...section, items })}>
          {(item, set) => (
            <>
              <Text label={f.title} required value={item.title} max={L.itemTitle} onChange={(title) => set({ ...item, title })} />
              <LongText label={f.text} rows={2} value={item.text} max={L.itemText} onChange={(text) => set({ ...item, text })} />
            </>
          )}
        </Items>
      );
    case "stats":
      return (
        <Items items={section.items} max={MAX_ITEMS.stats} name={t.items.stats} empty={{ value: "", label: "" }} onChange={(items) => onSection({ ...section, items })}>
          {(item, set) => (
            <>
              <Text label={f.value} required value={item.value} max={L.value} onChange={(value) => set({ ...item, value })} />
              <Text label={t.statLabel} required value={item.label} max={L.itemTitle} onChange={(label) => set({ ...item, label })} />
            </>
          )}
        </Items>
      );
    case "testimonials":
      return (
        <Items items={section.items} max={MAX_ITEMS.testimonials} name={t.items.testimonials} empty={{ quote: "", name: "", detail: "" }} onChange={(items) => onSection({ ...section, items })}>
          {(item, set) => (
            <>
              <LongText label={f.quote} required rows={3} value={item.quote} max={L.quote} onChange={(quote) => set({ ...item, quote: quote.replace(/\n/g, " ") })} />
              <Text label={f.name} required value={item.name} max={L.name} onChange={(name) => set({ ...item, name })} />
              <Text label={f.detail} value={item.detail} max={L.name} hint={t.detailHint} onChange={(detail) => set({ ...item, detail })} />
            </>
          )}
        </Items>
      );
    case "videos":
      return (
        <>
          <Text label={f.text} value={section.text} max={L.subtitle} onChange={(text) => onSection({ ...section, text })} />
          <p className="muted">{t.videosHelp}</p>
          <Items items={section.items} max={MAX_ITEMS.videos} name={t.items.videos} empty={{ video: "", name: "", detail: "" }} onChange={(items) => onSection({ ...section, items })}>
            {(item, set) => (
              <>
                <Text label={f.video} required value={asLink(item.video)} max={300} hint={t.videoHint} onChange={(video) => set({ ...item, video })} />
                <Text label={f.name} required value={item.name} max={L.name} onChange={(name) => set({ ...item, name })} />
                <Text label={f.detail} value={item.detail} max={L.name} hint={t.detailHint} onChange={(detail) => set({ ...item, detail })} />
              </>
            )}
          </Items>
        </>
      );
    case "faq":
      return (
        <Items items={section.items} max={MAX_ITEMS.faq} name={t.items.faq} empty={{ question: "", answer: "" }} onChange={(items) => onSection({ ...section, items })}>
          {(item, set) => (
            <>
              <Text label={f.question} required value={item.question} max={L.question} onChange={(question) => set({ ...item, question })} />
              <LongText label={f.answer} required rows={3} value={item.answer} max={L.answer} onChange={(answer) => set({ ...item, answer })} />
            </>
          )}
        </Items>
      );
    case "cta":
      return (
        <>
          <Text label={f.text} value={section.text} max={L.subtitle} onChange={(text) => onSection({ ...section, text })} />
          <Select label={f.photo} value={section.photo} options={[{ value: "none" as const, label: t.noPhoto }, ...photos]} onChange={(photo) => onSection({ ...section, photo })} />
          <ButtonFields title={t.button} value={section.button} onChange={(button) => onSection({ ...section, button })} />
        </>
      );
  }
}

export function SectionEditor(props: ContentProps & { section: WebsiteSection; onSection: (section: WebsiteSection) => void }) {
  const { section, onSection } = props;
  return (
    <>
      <Text label={t.fields.title} required value={section.title} max={L.title} onChange={(title) => onSection({ ...section, title })} />
      <OwnFields {...props} />
      {/* The photo is the background of a banner with a photo. */}
      {section.type === "banner" && section.layout === "photo" ? null : (
        <>
          <Choice label={t.background} value={section.background} options={backgrounds} onChange={(background) => onSection({ ...section, background })} />
          <Select label={t.pattern} value={section.pattern} options={patterns} onChange={(pattern) => onSection({ ...section, pattern })} />
        </>
      )}
    </>
  );
}
