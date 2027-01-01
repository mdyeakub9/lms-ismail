import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { Client } from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { TEST_DATABASE_URL } from "../../test/urls.js";

// Runs the real migrations in a schema of its own, with data from before
// subjects existed (REQ-API-090).

const folder = new URL("../../../prisma/migrations/", import.meta.url);
const SUBJECTS = "20270101150000_course_subjects";
const schema = `migration_${randomUUID().replaceAll("-", "")}`;
const db = new Client({ connectionString: TEST_DATABASE_URL });

const migration = (name: string) => readFileSync(new URL(`${name}/migration.sql`, folder), "utf8").replaceAll('"public".', "");
const rows = async (sql: string) => (await db.query(sql)).rows as Record<string, unknown>[];

afterAll(async () => {
  await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await db.end();
});

describe("moving existing courses to subjects (REQ-API-090)", () => {
  it("gives every course one subject with its sections and its instructor, and ends the review statuses", async () => {
    await db.connect();
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    const before = readdirSync(folder).filter((name) => /^\d/.test(name) && name < SUBJECTS);
    for (const name of before.sort()) await db.query(migration(name));

    const teacher = randomUUID();
    await db.query(`INSERT INTO users (id, email, name, role, updated_at) VALUES ($1, 'a@example.com', 'A', 'INSTRUCTOR', now())`, [teacher]);
    const long = `${"x".repeat(99)} ${"y".repeat(50)}`;
    const courses = [
      ["Algebra", "PUBLISHED", null, null],
      ["Waiting", "IN_REVIEW", null, null],
      ["Sent back", "CHANGES_REQUESTED", "Add a summary", null],
      ["Stopped", "UNPUBLISHED", "Video is private", null],
      [long, "DRAFT", null, "2026-12-25"],
    ];
    for (const [title, status, reason, deletedAt] of courses) {
      const course = randomUUID();
      const section = randomUUID();
      await db.query(
        `INSERT INTO courses (id, instructor_id, title, status, review_reason, deleted_at, updated_at) VALUES ($1, $2, $3, $4::"CourseStatus", $5, $6, now())`,
        [course, teacher, title, status, reason, deletedAt],
      );
      await db.query(`INSERT INTO course_sections (id, course_id, title, position, updated_at) VALUES ($1, $2, 'S', 0, now())`, [section, course]);
      await db.query(
        `INSERT INTO lessons (id, course_id, section_id, title, position, updated_at) VALUES ($1, $2, $3, 'L', 0, now())`,
        [randomUUID(), course, section],
      );
    }

    await db.query(migration(SUBJECTS));

    const after = await rows(`
      SELECT c.title, c.status::text, c.unpublish_reason, c.created_by_id, s.name, s.position, (s.deleted_at IS NULL) AS live,
             i.instructor_id, (SELECT count(*)::int FROM lessons l JOIN course_sections x ON x.id = l.section_id WHERE x.subject_id = s.id) AS lessons
      FROM courses c JOIN course_subjects s ON s.course_id = c.id JOIN subject_instructors i ON i.subject_id = s.id`);
    const of = (title: string) => after.filter((r) => r.title === title);
    const common = { created_by_id: teacher, instructor_id: teacher, position: 0, lessons: 1 };
    expect(after).toHaveLength(courses.length);
    expect(of("Algebra")).toEqual([{ ...common, title: "Algebra", name: "Algebra", status: "PUBLISHED", unpublish_reason: null, live: true }]);
    expect(of("Waiting")).toMatchObject([{ status: "DRAFT" }]);
    expect(of("Sent back")).toMatchObject([{ status: "DRAFT", unpublish_reason: null }]);
    expect(of("Stopped")).toMatchObject([{ status: "UNPUBLISHED", unpublish_reason: "Video is private" }]);
    expect(of(long)).toMatchObject([{ name: "x".repeat(99), live: false }]);
  });
});
