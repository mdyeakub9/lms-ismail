import { DEFAULT_WEBSITE_CONTENT, MENU_PAGES } from "@lms/shared";
import { hasPage } from "@lms/ui/website";
import { describe, expect, it } from "vitest";
import { contentSecurityPolicy } from "./csp";
import { memo } from "./memo";
import { priceText } from "./messages";
import { excerpt, listHref, pageOf, searchOf } from "./query";

describe("Content-Security-Policy (REQ-LND-015)", () => {
  it("allows no inline or eval code in production", () => {
    const csp = contentSecurityPolicy("abc", false);
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic';");
    expect(csp).not.toContain("unsafe");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("allows frames only from YouTube's privacy-enhanced player (REQ-LND-018)", () => {
    const csp = contentSecurityPolicy("abc", false);
    expect(csp).toContain("; frame-src https://www.youtube-nocookie.com;");
    expect(csp).toContain("; img-src 'self' data:;");
    expect(csp.match(/https:/g)).toHaveLength(1);
  });

  it("adds only our own uploaded pictures for pictures, and nothing else changes (REQ-LND-070)", () => {
    const without = contentSecurityPolicy("abc", false);
    for (const pictures of ["https://api.example.com/files", "https://api.example.com/files/"]) {
      const csp = contentSecurityPolicy("abc", false, pictures);
      expect(csp).toContain("; img-src 'self' data: https://api.example.com/files/;");
      expect(csp.replace(" https://api.example.com/files/", "")).toBe(without);
    }
    expect(contentSecurityPolicy("abc", false, "")).toBe(without);
  });
});

describe("course price (REQ-LND-010)", () => {
  it("shows an amount or Free, and nothing when the price is not set", () => {
    expect(priceText(150_000, "BDT")).toBe("BDT 1,500.00");
    expect(priceText(0, "BDT")).toBe("Free");
    expect(priceText(null, "BDT")).toBeNull();
  });
});

describe("memo (REQ-LND-008)", () => {
  it("shares one request and refreshes after the time is over", async () => {
    let time = 0;
    let calls = 0;
    const get = memo(async () => ++calls, 1000, () => time);
    expect(await Promise.all([get(), get()])).toEqual([1, 1]);
    time = 999;
    expect(await get()).toBe(1);
    time = 1000;
    expect(await get()).toBe(2);
  });

  it("keeps the last good answer while the source fails", async () => {
    let time = 0;
    let fail = false;
    const get = memo(async () => {
      if (fail) throw new Error("down");
      return "good";
    }, 1000, () => time);
    await get();
    fail = true;
    time = 5000;
    expect(await get()).toBe("good");
  });

  it("reports the failure when there was never an answer, and tries again", async () => {
    let fail = true;
    const get = memo(async () => {
      if (fail) throw new Error("down");
      return "good";
    }, 1000);
    await expect(get()).rejects.toThrow("down");
    fail = false;
    expect(await get()).toBe("good");
  });
});

describe("address bar input", () => {
  it("falls back to page 1 and cuts long searches", () => {
    expect([pageOf("3"), pageOf("0"), pageOf("-1"), pageOf("1e9"), pageOf(["2", "3"]), pageOf(undefined)]).toEqual([3, 1, 1, 1, 1, 1]);
    expect(searchOf(` ${"x".repeat(200)}`)).toHaveLength(100);
    expect(searchOf(["a"])).toBe("");
  });

  it("builds list links and short descriptions", () => {
    expect(listHref("/courses", 1)).toBe("/courses");
    expect(listHref("/courses", 2, "a&b")).toBe("/courses?q=a%26b&page=2");
    expect(excerpt("one\ntwo three", 9)).toBe("one two…");
  });
});

describe("pages of the website (REQ-LND-020)", () => {
  const pagesOf = (content: typeof DEFAULT_WEBSITE_CONTENT) => MENU_PAGES.filter((page) => hasPage(content, page));

  it("has no page for what is not filled in or hidden", () => {
    expect(pagesOf(DEFAULT_WEBSITE_CONTENT)).toEqual(["services", "courses", "notices"]);
    const sections = DEFAULT_WEBSITE_CONTENT.sections.map((section) => ({ ...section, hidden: true }));
    expect(pagesOf({ ...DEFAULT_WEBSITE_CONTENT, sections })).toEqual(["courses", "notices"]);
  });

  it("has the team page with the first member, and the contact page with the first detail", () => {
    const team = { text: "", members: [{ name: "Karim", role: "", text: "", photo: "" }] };
    expect(pagesOf({ ...DEFAULT_WEBSITE_CONTENT, team, contactPhone: "01711000000" })).toEqual(["services", "team", "courses", "notices", "contact"]);
  });
});
