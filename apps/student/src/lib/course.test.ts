import { describe, expect, it } from "vitest";
import { byLine, courseLessonId, courseToContinue, neighbours, nextLesson, percent, subjectOf } from "./course.js";

const lesson = (id: string, completed = false) => ({ id, title: id, completed });
const subject = (done: string[]) => ({
  sections: [
    { id: "s1", title: "S1", lessons: ["a", "b"].map((id) => lesson(id, done.includes(id))) },
    { id: "s2", title: "S2", lessons: [] },
    { id: "s3", title: "S3", lessons: [lesson("c", done.includes("c"))] },
  ],
});

describe("order inside a subject (REQ-STU-014, 090)", () => {
  it("opens the first lesson that is not complete, or the first when all are", () => {
    expect(nextLesson(subject([]))?.id).toBe("a");
    expect(nextLesson(subject(["a", "b"]))?.id).toBe("c");
    expect(nextLesson(subject(["a", "b", "c"]))?.id).toBe("a");
    expect(nextLesson({ sections: [] })).toBeUndefined();
  });

  it("finds the lessons before and after, across sections", () => {
    expect(neighbours(subject([]), "a")).toMatchObject({ previous: undefined, next: { id: "b" } });
    expect(neighbours(subject([]), "b")).toMatchObject({ previous: { id: "a" }, next: { id: "c" } });
    expect(neighbours(subject([]), "c")).toMatchObject({ previous: { id: "b" }, next: undefined });
    expect(neighbours(subject([]), "x")).toEqual({});
  });

  it("counts progress in percent", () => {
    expect(percent(0, 0)).toBe(0);
    expect(percent(1, 3)).toBe(33);
  });
});

describe("subjects of a course (REQ-STU-090)", () => {
  const other = { sections: [{ id: "s4", title: "S4", lessons: [lesson("d")] }] };
  const full = { id: "x", name: "X", instructorNames: [], lessonCount: 3, completedCount: 0, ...subject([]) };

  it("finds the subject of a lesson, so previous and next stay inside it", () => {
    const course = { subjects: [subject([]), other] };
    expect(subjectOf(course, "d")).toBe(other);
    expect(neighbours(other, "d")).toEqual({ previous: undefined, next: undefined });
    expect(subjectOf(course, "x")).toBeUndefined();
  });

  it("goes on where the API says, or opens the first lesson when everything is complete", () => {
    expect(courseLessonId({ continueLessonId: "c", subjects: [full] })).toBe("c");
    expect(courseLessonId({ continueLessonId: null, subjects: [full] })).toBe("a");
    expect(courseLessonId({ continueLessonId: null, subjects: [] })).toBeUndefined();
  });

  it("names up to two instructors, then how many more", () => {
    expect(byLine([])).toBe("");
    expect(byLine(["Kamrul", "Nusrat"])).toBe("By Kamrul, Nusrat");
    expect(byLine(["Kamrul", "Nusrat", "Tanvir", "Rahim"])).toBe("By Kamrul, Nusrat and 2 more");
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
