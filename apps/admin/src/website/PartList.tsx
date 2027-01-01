import { MAX_SECTIONS, type SectionType, type WebsiteSection } from "@lms/shared";
import { Button, ConfirmButton, Icon, IconButton, type IconName } from "@lms/ui";
import { useState } from "react";
import { websiteText as t } from "../lib/messages.js";
import { SITE_PARTS, moveTo, type SitePart } from "./model.js";

export const SECTION_ICONS: Record<SectionType, IconName> = {
  banner: "home",
  services: "star",
  subjects: "check",
  courses: "book",
  tour: "eye",
  notices: "bell",
  about: "info",
  contact: "phone",
  text: "log",
  features: "check",
  steps: "steps",
  stats: "chart",
  testimonials: "chat",
  videos: "video",
  faq: "question",
  cta: "cursor",
};
const SITE_ICONS: Record<SitePart, IconName> = { colours: "palette", header: "menu", footer: "footer", team: "users", info: "info", search: "search" };

// Every part of the website: the sections of the home page in their order, and
// what belongs to the whole website (REQ-ADM-032).
export function PartList({
  sections,
  onSections,
  onOpen,
  onAdd,
  onReadyMade,
}: {
  sections: WebsiteSection[];
  onSections: (sections: WebsiteSection[]) => void;
  onOpen: (part: string) => void;
  onAdd: () => void;
  /** Replaces the sections and menu links with the ready-made page (REQ-ADM-033, 036). */
  onReadyMade: () => void;
}) {
  const [dragged, setDragged] = useState<string | null>(null);
  return (
    <>
      <h3>{t.sectionsTitle}</h3>
      <ul className="parts">
        {sections.map((section, i) => (
          <li
            key={section.id}
            draggable
            className={`${section.hidden ? "is-hidden" : ""} ${dragged === section.id ? "is-dragged" : ""}`.trim()}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", section.id);
              setDragged(section.id);
            }}
            onDragOver={(e) => {
              if (!dragged) return;
              e.preventDefault();
              if (dragged !== section.id) onSections(moveTo(sections, dragged, i));
            }}
            onDrop={(e) => e.preventDefault()}
            onDragEnd={() => setDragged(null)}
          >
            <span className="grip"><Icon name="grip" /></span>
            <button type="button" className="part" onClick={() => onOpen(section.id)}>
              <Icon name={SECTION_ICONS[section.type]} />
              <span><strong>{section.title || t.types[section.type].name}</strong><small>{t.types[section.type].name}</small></span>
            </button>
            <IconButton
              icon={section.hidden ? "hidden" : "eye"}
              label={`${section.hidden ? t.show : t.hide}: ${section.title}`}
              onClick={() => onSections(sections.map((s) => (s.id === section.id ? { ...s, hidden: !s.hidden } : s)))}
            />
          </li>
        ))}
      </ul>
      {sections.length < MAX_SECTIONS ? <Button icon="plus" className="add-part" onClick={onAdd}>{t.addSection}</Button> : <p className="muted">{t.sectionsFull(MAX_SECTIONS)}</p>}
      <ConfirmButton className="add-part" label={t.readyMade} question={t.confirmReadyMade} cancelLabel={t.cancel} onConfirm={onReadyMade} />
      <h3>{t.siteTitle}</h3>
      <ul className="parts">
        {SITE_PARTS.map((part) => (
          <li key={part}>
            <button type="button" className="part" onClick={() => onOpen(part)}>
              <Icon name={SITE_ICONS[part]} />
              <span><strong>{t.siteParts[part]}</strong></span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
