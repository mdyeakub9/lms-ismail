import { CreateLessonRequestSchema, parseYouTubeVideoId } from "@lms/shared";
import { describe, expect, it } from "vitest";

const ID = "dQw4w9WgXcQ";

describe("YouTube link parsing (REQ-INS-012)", () => {
  it.each([
    ID,
    ` ${ID} `,
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=42s`,
    `https://m.youtube.com/watch?list=x&v=${ID}`,
    `http://www.youtube.com/watch?v=${ID}`,
    `www.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}?rel=0`,
  ])("accepts %s", (input) => {
    expect(parseYouTubeVideoId(input)).toBe(ID);
  });

  it.each([
    "",
    "short",
    `${ID}x`,
    `https://evil.example.com/watch?v=${ID}`,
    `https://youtube.com.evil.example/watch?v=${ID}`,
    `https://www.youtube.com/watch?v=${ID}x`,
    `https://www.youtube.com/channel/${ID}`,
    `https://www.youtube-nocookie.com/watch?v=${ID}`,
    `https://user:pw@www.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com:8443/watch?v=${ID}`,
    `javascript:alert(1)//youtu.be/${ID}`,
    `ftp://youtu.be/${ID}`,
    `https://youtu.be/${ID}/extra`,
    `<script>${ID}</script>`,
  ])("refuses %s", (input) => {
    expect(parseYouTubeVideoId(input)).toBeNull();
  });

  it("the lesson schema stores only the ID", () => {
    const parsed = CreateLessonRequestSchema.parse({ title: "L1", video: `https://youtu.be/${ID}` });
    expect(parsed.video).toBe(ID);
    expect(CreateLessonRequestSchema.safeParse({ title: "L1", video: "https://vimeo.com/1" }).success).toBe(false);
  });
});
