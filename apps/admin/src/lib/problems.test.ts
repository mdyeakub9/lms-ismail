import { describe, expect, it } from "vitest";
import { publishProblems } from "./problems.js";

const subject = (lessonCount: number, lessonsWithoutVideo = 0) => ({ lessonCount, lessonsWithoutVideo });

describe("what is missing before publishing (REQ-ADM-091)", () => {
  it("needs a lesson in at least one subject; the others may be empty", () => {
    expect(publishProblems([])).toEqual(["no_lessons"]);
    expect(publishProblems([subject(0), subject(0)])).toEqual(["no_lessons"]);
    expect(publishProblems([subject(0), subject(3)])).toEqual([]);
  });

  it("does not allow a lesson without a video in any subject", () => {
    expect(publishProblems([subject(3), subject(2, 1)])).toEqual(["lesson_without_video"]);
  });
});
