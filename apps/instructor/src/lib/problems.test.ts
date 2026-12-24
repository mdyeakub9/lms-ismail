import type { LessonView, SectionView } from "@lms/shared";
import { describe, expect, it } from "vitest";
import { submitProblems } from "./problems.js";

const lesson = (videoId: string | null): LessonView => ({ id: "l", title: "Lesson", videoId, notes: "", position: 0 });
const section = (...lessons: LessonView[]): SectionView => ({ id: "s", title: "Section", position: 0, lessons });

describe("what is missing before submitting (REQ-INS-015)", () => {
  it("lists every open point of an empty course", () => {
    expect(submitProblems({ sections: [] })).toEqual(["no_sections", "no_lessons"]);
    expect(submitProblems({ sections: [section()] })).toEqual(["no_lessons"]);
  });

  it("does not allow a lesson without a video", () => {
    expect(submitProblems({ sections: [section(lesson("M7lc1UVf-VE"), lesson(null))] })).toEqual(["lesson_without_video"]);
  });

  it("finds nothing when every lesson has a video", () => {
    expect(submitProblems({ sections: [section(lesson("M7lc1UVf-VE")), section()] })).toEqual([]);
  });
});
