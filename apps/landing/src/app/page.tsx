import { HomeSections } from "@lms/ui/website";
import { PageLink, VideoPicture } from "../components/site";
import { getContent, listCourses, listNotices } from "../lib/api";
import { loginUrl, registerUrl } from "../lib/config";

// REQ-LND-008, 016. A part without content is left out, also when the API cannot be reached.
export default async function HomePage() {
  const [content, courses, notices] = await Promise.all([getContent(), listCourses(), listNotices()]);
  return (
    <HomeSections
      content={content}
      courses={courses.ok ? courses.data.items : []}
      notices={notices.ok ? notices.data.items : []}
      Link={PageLink}
      VideoPicture={VideoPicture}
      loginUrl={loginUrl()}
      registerUrl={registerUrl()}
    />
  );
}
