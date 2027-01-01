import type { WebsiteContent, WebsiteSection } from "@lms/shared";
import { z } from "zod";

// Website texts stored by an earlier version of the LMS (REQ-API-033, 034, 036, 037). They
// are turned into the current form when they are read, and stored in it with the
// next save or publish. Anything else is returned as it is.

const FirstVersionSchema = z.object({
  siteName: z.string(),
  heroTitle: z.string(),
  heroSubtitle: z.string(),
  heroButton: z.string(),
  about: z.string(),
  contactEmail: z.string(),
  contactPhone: z.string(),
  contactAddress: z.string(),
  seoTitle: z.string(),
  seoDescription: z.string(),
});

/** Before the website had sections: the same parts in the order of the old home page. */
function withoutSections(json: unknown): unknown {
  const old = FirstVersionSchema.safeParse(json);
  if (!old.success) return json;
  const { heroTitle, heroSubtitle, heroButton, ...rest } = old.data;
  const base = { hidden: false, background: "white", pattern: "none" } as const;
  const sections: WebsiteSection[] = [
    {
      ...base,
      id: "banner",
      type: "banner",
      badge: "",
      title: heroTitle,
      subtitle: heroSubtitle,
      layout: "photo",
      photos: ["tiles", "deoband", "quran"],
      button: { label: heroButton, target: "register" },
      secondButton: { label: "Browse courses", target: "courses" },
    },
    { ...base, id: "courses", type: "courses", title: "Newest courses", count: 6 },
    { ...base, id: "notices", type: "notices", title: "Latest notices", count: 3 },
    // The old page named the site above the about text.
    { ...base, id: "about", type: "about", background: "light", title: `About ${rest.siteName}` },
    { ...base, id: "contact", type: "contact", background: "light", title: "Contact us" },
  ];
  return {
    ...rest,
    theme: "green",
    menu: { services: true, team: true, courses: true, notices: true, about: true, contact: true },
    team: { text: "", members: [] },
    footerText: "",
    sections,
  } satisfies WebsiteContent;
}

const DrawnBannerSchema = z.looseObject({
  sections: z.array(z.looseObject({ type: z.string(), layout: z.string().optional(), badge: z.string().optional() })),
});

/** Before the banner had a photo and a line above the title: it had a drawing. */
function withDrawing(json: unknown): unknown {
  const old = DrawnBannerSchema.safeParse(json);
  if (!old.success) return json;
  return {
    ...old.data,
    sections: old.data.sections.map((section) =>
      section.type === "banner"
        ? { ...section, badge: section.badge ?? "", layout: section.layout === "drawing" ? "photo" : section.layout }
        : section,
    ),
  };
}

const SectionsSchema = z.looseObject({ sections: z.array(z.looseObject({ type: z.string() })) });

/** Before sections had patterns, and the banner and the call to action a choice of photos: they look as they did. */
function withoutPatterns(json: unknown): unknown {
  const old = SectionsSchema.safeParse(json);
  if (!old.success) return json;
  return {
    ...old.data,
    sections: old.data.sections.map((section) => ({
      pattern: "none",
      ...(section.type === "banner" ? { photos: ["tiles", "deoband", "quran"] } : {}),
      ...(section.type === "cta" ? { photo: "none" } : {}),
      ...section,
    })),
  };
}

const MenuSchema = z.looseObject({ menu: z.looseObject({}) });

/** Before the website had a services and a team page. */
function withoutTeam(json: unknown): unknown {
  const old = MenuSchema.safeParse(json);
  if (!old.success) return json;
  return { team: { text: "", members: [] }, ...old.data, menu: { services: true, team: true, ...old.data.menu } };
}

export const toCurrentVersion = (json: unknown): unknown => withoutTeam(withoutPatterns(withDrawing(withoutSections(json))));
