import { useEffect, useRef, useState } from "react";
import type { ApiClient } from "../lib/api.js";
import { useSession } from "../lib/session.js";

// Pictures already loaded, so going from lesson to lesson does not load them again. Dropped at logout.
const loaded = new WeakMap<ApiClient, Map<string, Promise<string>>>();

function load(api: ApiClient, path: string): Promise<string> {
  let pictures = loaded.get(api);
  if (!pictures) {
    const fresh = new Map<string, Promise<string>>();
    loaded.set(api, fresh);
    api.onAuthChange((loggedIn) => {
      if (!loggedIn) fresh.clear();
    });
    pictures = fresh;
  }
  let picture = pictures.get(path);
  if (!picture) {
    picture = api.picture(path);
    pictures.set(path, picture);
  }
  return picture;
}

/** The picture of a lesson's video (REQ-STU-016), loaded when it comes into view. Without one, only the plain box behind it shows. */
export function LessonPicture({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const { api } = useSession();
  const box = useRef<HTMLSpanElement>(null);
  const [src, setSrc] = useState("");

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        load(api, `/student/courses/${courseId}/lessons/${lessonId}/picture`).then(
          (picture) => active && setSrc(picture),
          () => undefined,
        );
      },
      { rootMargin: "200px" },
    );
    observer.observe(element);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [api, courseId, lessonId]);

  return <span ref={box} className="thumb-picture">{src ? <img src={src} alt="" /> : null}</span>;
}
