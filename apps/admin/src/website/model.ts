import {
  MAX_ITEMS,
  MAX_SECTIONS,
  ONCE_ONLY,
  WebsiteContentSchema,
  type SectionOf,
  type SectionType,
  type WebsiteContent,
  type WebsiteSection,
} from "@lms/shared";
import { starterText as s } from "./starter.js";

// Changes to the draft in the website builder (REQ-ADM-032). No screen code here.

/** Parts of the website that are not a section of the home page. */
export const SITE_PARTS = ["colours", "header", "footer", "team", "info", "search"] as const;
export type SitePart = (typeof SITE_PARTS)[number];

export const isSitePart = (part: string): part is SitePart => (SITE_PARTS as readonly string[]).includes(part);

/** An ID that no section of the page has, and that no site part is called. */
export function newId(sections: readonly WebsiteSection[], type: SectionType): string {
  const taken = new Set(sections.map((section) => section.id));
  let n = 1;
  while (taken.has(`${type}-${n}`)) n++;
  return `${type}-${n}`;
}

export function canAdd(sections: readonly WebsiteSection[], type: SectionType): boolean {
  return sections.length < MAX_SECTIONS && !(ONCE_ONLY.includes(type) && sections.some((section) => section.type === type));
}

/** A new section with starter texts, so the preview shows at once what it is for. */
export function newSection(sections: readonly WebsiteSection[], type: SectionType): WebsiteSection {
  const base = { id: newId(sections, type), hidden: false, background: "white" as const, pattern: "none" as const, title: s.titles[type] };
  switch (type) {
    case "banner":
      return {
        ...base,
        type,
        badge: "",
        subtitle: "",
        layout: "arches",
        photos: ["tiles", "deoband", "quran"],
        button: { label: s.register, target: "register" },
        secondButton: { label: "", target: "courses" },
      };
    case "courses":
      return { ...base, type, count: 6 };
    case "notices":
      return { ...base, type, count: 3 };
    case "services":
      return {
        ...base,
        type,
        text: "",
        items: [{ photo: "books", label: "", title: s.serviceTitle, text: s.itemText, points: "", button: { label: s.register, target: "register" } }],
        together: { title: "", text: "", button: { label: "", target: "register" } },
      };
    case "subjects":
      return { ...base, type, text: "", items: [{ title: s.groupTitle, subjects: s.subjects }] };
    case "tour":
      return { ...base, type, text: "", items: [{ picture: "lesson", title: s.itemTitle, text: s.itemText }] };
    case "videos":
      return { ...base, type, text: "", items: [] };
    case "about":
    case "contact":
      return { ...base, type };
    case "text":
      return { ...base, type, text: s.text, button: { label: "", target: "register" } };
    case "features":
      return { ...base, type, items: (["video", "users", "clock"] as const).map((icon) => ({ icon, title: s.itemTitle, text: s.itemText })) };
    case "steps":
      return { ...base, type, items: [1, 2, 3].map(() => ({ title: s.stepTitle, text: s.itemText })) };
    case "stats":
      return { ...base, type, background: "light", items: s.stats.map((label) => ({ value: "0", label })) };
    case "testimonials":
      return { ...base, type, background: "light", items: [{ quote: s.quote, name: s.name, detail: "" }] };
    case "faq":
      return { ...base, type, items: [{ question: s.question, answer: s.answer }] };
    case "cta":
      return { ...base, type, background: "dark", text: "", photo: "none", button: { label: s.register, target: "register" } };
  }
}

/** Puts `section` right after the section `after`, or at the end. */
export function insertAfter(sections: readonly WebsiteSection[], section: WebsiteSection, after: string | null): WebsiteSection[] {
  const at = sections.findIndex((other) => other.id === after);
  return at < 0 ? [...sections, section] : [...sections.slice(0, at + 1), section, ...sections.slice(at + 1)];
}

/** Moves a section to a place in the list; places outside the list do nothing. */
export function moveTo(sections: readonly WebsiteSection[], id: string, to: number): WebsiteSection[] {
  const from = sections.findIndex((section) => section.id === id);
  const moved = sections.find((section) => section.id === id);
  if (!moved || from === to || to < 0 || to >= sections.length) return [...sections];
  const rest = sections.filter((section) => section.id !== id);
  return [...rest.slice(0, to), moved, ...rest.slice(to)];
}

export type ItemSection = SectionOf<keyof typeof MAX_ITEMS>;

const SITE_FIELDS: Record<string, SitePart> = {
  theme: "colours",
  siteName: "header",
  menu: "header",
  footerText: "footer",
  team: "team",
  about: "info",
  contactEmail: "info",
  contactPhone: "info",
  contactAddress: "info",
  seoTitle: "search",
  seoDescription: "search",
};

/** The first thing that cannot be saved: which part to open, and the name of the field. */
export type Problem = { part: string | null; field: string };

export function firstProblem(content: WebsiteContent): Problem | null {
  const parsed = WebsiteContentSchema.safeParse(content);
  if (parsed.success) return null;
  const path = parsed.error.issues[0]?.path ?? [];
  const [top, index] = path;
  const field = String(path.findLast((step) => typeof step === "string") ?? "");
  if (top === "sections" && typeof index === "number") return { part: content.sections.at(index)?.id ?? null, field };
  return { part: Object.entries(SITE_FIELDS).find(([name]) => name === top)?.[1] ?? null, field };
}
