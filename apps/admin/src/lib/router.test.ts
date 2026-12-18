import { describe, expect, it } from "vitest";
import { match } from "./router.js";

describe("router match", () => {
  it("matches fixed and :param parts", () => {
    expect(match("/students/:id", "/students/abc")).toEqual({ id: "abc" });
    expect(match("/:page", "/admins")).toEqual({ page: "admins" });
    expect(match("/students/:id", "/students")).toBeNull();
    expect(match("/students/:id", "/teachers/abc")).toBeNull();
  });
});
