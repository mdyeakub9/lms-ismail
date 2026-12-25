import { describe, expect, it } from "vitest";
import { courseToContinue, neighbours, nextLesson, percent } from "./course.js";

const lesson = (id: string, completed = false) => ({ id, title: id, completed });
const course = (done: string[]) => ({
  sections: [
    { id: "s1", title: "S1", lessons: ["a", "b"].map((id) => lesson(id, done.includes(id))) },
    { id: "s2", title: "S2", lessons: [] },
    { id: "s3", title: "S3", lessons: [lesson("c", done.includes("c"))] },
  ],
});

describe("course order (REQ-STU-014)", () => {
  it("opens the first lesson that is not complete, or the first when all are", () => {
    expect(nextLesson(course([]))?.id).toBe("a");
    expect(nextLesson(course(["a", "b"]))?.id).toBe("c");
    expect(nextLesson(course(["a", "b", "c"]))?.id).toBe("a");
    expect(nextLesson({ sections: [] })).toBeUndefined();
  });

  it("finds the lessons before and after, across sections", () => {
    expect(neighbours(course([]), "a")).toMatchObject({ previous: undefined, next: { id: "b" } });
    expect(neighbours(course([]), "b")).toMatchObject({ previous: { id: "a" }, next: { id: "c" } });
    expect(neighbours(course([]), "c")).toMatchObject({ previous: { id: "b" }, next: undefined });
    expect(neighbours(course([]), "x")).toEqual({});
  });

  it("counts progress in percent", () => {
    expect(percent(0, 0)).toBe(0);
    expect(percent(1, 3)).toBe(33);
  });
});

describe("courseToContinue (REQ-STU-017)", () => {
  const course = (id: string, completedCount: number, lessonCount = 4, available = true) => ({ id, completedCount, lessonCount, available });

  it("takes a begun course before a new one, and skips finished ones", () => {
    expect(courseToContinue([course("new", 0), course("done", 4), course("begun", 1)])?.id).toBe("begun");
    expect(courseToContinue([course("done", 4), course("new", 0)])?.id).toBe("new");
  });

  it("not allowed: a course that is not available, has no lessons or is finished", () => {
    expect(courseToContinue([course("off", 1, 4, false), course("empty", 0, 0), course("done", 4)])).toBeUndefined();
  });
});
