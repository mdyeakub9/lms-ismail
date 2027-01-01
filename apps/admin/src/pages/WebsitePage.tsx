import type { AdminWebsiteResponse, Page, PublicCourseListItem, PublicNotice } from "@lms/shared";
import { Alert } from "@lms/ui";
import { useState } from "react";
import { navigate } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { Builder } from "../website/Builder.js";

const nothing = { items: [] };

// REQ-ADM-032: "Website" opens the builder; closing it leads back to the settings.
export function WebsitePage() {
  const { api } = useSession();
  const { data, error, setData } = useLoad("/admin/website", async () => {
    // The same published courses and notices that visitors get. The builder also works without them.
    const [website, courses, notices] = await Promise.all([
      api.get<AdminWebsiteResponse>("/admin/website"),
      api.get<Page<PublicCourseListItem>>("/public/courses?pageSize=12").catch(() => nothing),
      api.get<Page<PublicNotice>>("/public/notices?pageSize=10").catch(() => nothing),
    ]);
    return { website, courses: courses.items, notices: notices.items };
  });
  /** Goes up when another admin's newest texts replace what is in the form. */
  const [round, setRound] = useState(0);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return null;
  return (
    <Builder
      key={round}
      {...data}
      onSaved={(website) => setData({ ...data, website })}
      onNewest={() => {
        void api.get<AdminWebsiteResponse>("/admin/website").then((website) => {
          setData({ ...data, website });
          setRound((n) => n + 1);
        });
      }}
      onClose={() => navigate("/account")}
    />
  );
}
