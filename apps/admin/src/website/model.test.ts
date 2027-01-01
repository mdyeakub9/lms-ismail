import { DEFAULT_WEBSITE_CONTENT, SECTION_TYPES, WebsiteContentSchema } from "@lms/shared";
import { describe, expect, it } from "vitest";
import { canAdd, firstProblem, insertAfter, moveTo, newSection } from "./model.js";

const content = DEFAULT_WEBSITE_CONTENT;
const ids = (sections: { id: string }[]) => sections.map((s) => s.id);

describe("website builder (REQ-ADM-032)", () => {
  it("makes a valid section of every type", () => {
    for (const type of SECTION_TYPES) {
      const sections = [newSection([], type)];
      expect(WebsiteContentSchema.safeParse({ ...content, sections }).success, type).toBe(true);
    }
  });

  it("gives every new section its own ID", () => {
    const one = newSection(content.sections, "faq");
    const two = newSection([...content.sections, one], "faq");
    expect(one.id).not.toBe(two.id);
  });

  it("allows a banner, services, courses, notices, about and contact only once, and 20 sections in all", () => {
    expect(canAdd(content.sections, "banner")).toBe(false);
    expect(canAdd(content.sections, "services")).toBe(false);
    expect(canAdd([], "banner")).toBe(true);
    expect(canAdd(content.sections, "faq")).toBe(true);
    expect(canAdd(Array.from({ length: 20 }, () => newSection([], "faq")), "faq")).toBe(false);
  });

  it("moves and inserts sections", () => {
    const s = content.sections.filter((section) => ["banner", "courses", "notices", "about", "contact"].includes(section.type));
    expect(ids(moveTo(s, "contact", 0))).toEqual(["contact", "banner", "courses", "notices", "about"]);
    expect(ids(moveTo(s, "banner", 2))).toEqual(["courses", "notices", "banner", "about", "contact"]);
    expect(ids(moveTo(s, "banner", -1))).toEqual(ids(s));
    expect(ids(insertAfter(s, newSection(s, "cta"), "banner"))).toEqual(["banner", "cta-1", "courses", "notices", "about", "contact"]);
    expect(ids(insertAfter(s, newSection(s, "cta"), null)).at(-1)).toBe("cta-1");
  });

  it("names the part and field that cannot be saved", () => {
    expect(firstProblem(content)).toBeNull();
    expect(firstProblem({ ...content, siteName: " " })).toEqual({ part: "header", field: "siteName" });
    expect(firstProblem({ ...content, contactEmail: "nope" })).toEqual({ part: "info", field: "contactEmail" });
    expect(firstProblem({ ...content, team: { text: "", members: [{ name: "", role: "", text: "", photo: "" }] } })).toEqual({ part: "team", field: "name" });
    const faq = { ...newSection([], "faq"), items: [{ question: "", answer: "x" }] } as (typeof content.sections)[number];
    expect(firstProblem({ ...content, sections: [faq] })).toEqual({ part: "faq-1", field: "question" });
    const about = Array.from({ length: 8 }, (_, i) => ({ ...newSection([], "text"), id: `t${i}`, text: "x".repeat(2900) }) as (typeof content.sections)[number]);
    expect(firstProblem({ ...content, about: "x".repeat(4900), sections: [...about, ...about.map((s) => ({ ...s, id: `${s.id}b` }))] })).toEqual({
      part: null,
      field: "total",
    });
  });
});
