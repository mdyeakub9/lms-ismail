import { describe, expect, it } from "vitest";
import { neighbours, nextLesson, percent } from "./course.js";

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
