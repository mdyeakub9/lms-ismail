import { describe, expect, it } from "vitest";
import { parseStudentCsv } from "./csv.js";

describe("CSV parsing (REQ-API-018)", () => {
  it("reads quoted fields, escaped quotes and line breaks inside quotes", () => {
    const result = parseStudentCsv('name,email\n"Rahim ""Ronnie"" Uddin",r@example.com\n"Line\nBreak",l@example.com\n', 10);
    expect(result).toEqual({
      ok: true,
      rows: [
        { line: 2, name: 'Rahim "Ronnie" Uddin', email: "r@example.com" },
        { line: 3, name: "Line\nBreak", email: "l@example.com" },
      ],
    });
  });

  it("accepts a Bangla name and a header in any letter case", () => {
    const result = parseStudentCsv("Name,Email\nমোঃ করিম,k@example.com", 10);
    expect(result.ok && result.rows[0]?.name).toBe("মোঃ করিম");
  });

  it("refuses broken quotes, an empty file and a file with only a header", () => {
    expect(parseStudentCsv('name,email\n"open,a@b.co\n', 10).ok).toBe(false);
    expect(parseStudentCsv('name,email\nab"c,a@b.co\n', 10).ok).toBe(false);
    expect(parseStudentCsv("", 10).ok).toBe(false);
    expect(parseStudentCsv("name,email\n\n", 10).ok).toBe(false);
  });

  it("refuses text that is not plain text", () => {
    expect(parseStudentCsv("name,email\nA\u0001,a@b.co", 10).ok).toBe(false);
    expect(parseStudentCsv("name,email\nA\uFFFD,a@b.co", 10).ok).toBe(false);
  });
});
