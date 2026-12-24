import { describe, expect, it } from "vitest";
import { match } from "./router.js";

describe("router match", () => {
  it("matches fixed and :param parts", () => {
    expect(match("/courses/:id", "/courses/abc")).toEqual({ id: "abc" });
    expect(match("/:page", "/account")).toEqual({ page: "account" });
    expect(match("/courses/:id", "/courses")).toBeNull();
    expect(match("/courses/:id", "/lessons/abc")).toBeNull();
  });
});
