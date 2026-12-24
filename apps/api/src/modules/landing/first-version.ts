import { DEFAULT_WEBSITE_CONTENT, type WebsiteContent, type WebsiteSection } from "@lms/shared";
import { z } from "zod";

// Texts stored before the website had sections (REQ-API-033). They are read as
// sections in the order of the old home page, and stored in the new form with
// the next save or publish.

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

/** Turns the first form into the current one; anything else is returned as it is. */
export function fromFirstVersion(json: unknown): unknown {
  const old = FirstVersionSchema.safeParse(json);
  if (!old.success) return json;
  const { heroTitle, heroSubtitle, heroButton, ...rest } = old.data;
  const section = (section: WebsiteSection): WebsiteSection => {
    if (section.type === "banner") {
      return { ...section, title: heroTitle, subtitle: heroSubtitle, button: { label: heroButton, target: "register" } };
    }
    // The old page named the site above the about text.
    return section.type === "about" ? { ...section, title: `About ${rest.siteName}` } : section;
  };
  return { ...DEFAULT_WEBSITE_CONTENT, ...rest, sections: DEFAULT_WEBSITE_CONTENT.sections.map(section) } satisfies WebsiteContent;
}
