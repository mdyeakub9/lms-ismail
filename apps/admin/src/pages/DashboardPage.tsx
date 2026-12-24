import type { DashboardResponse } from "@lms/shared";
import { Alert, Card } from "../components/ui.js";
import { courseText } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

// REQ-ADM-014, 021: counts only; income comes with payments in a later phase.
export function DashboardPage() {
  const { api } = useSession();
  const { data, error } = useLoad("dashboard", () => api.get<DashboardResponse>("/admin/dashboard"));

  const tile = (label: string, value: number | undefined, href: string) => (
    <Link href={href} className="tile">
      <span className="tile-value">{value ?? "…"}</span>
      <span className="tile-label">{label}</span>
    </Link>
  );

  return (
    <>
      <h1>Dashboard</h1>
      <Alert>{error}</Alert>
      <Card title="Students">
        <div className="tiles">
          {tile("Active", data?.students.active, "/students?status=active")}
          {tile("Blocked", data?.students.blocked, "/students?status=blocked")}
          {tile("Waiting for password", data?.students.invited, "/students?status=invited")}
        </div>
      </Card>
      <Card title="Instructors">
        <div className="tiles">
          {tile("Active", data?.instructors.active, "/instructors?status=active")}
          {tile("Blocked", data?.instructors.blocked, "/instructors?status=blocked")}
          {tile("Waiting for password", data?.instructors.invited, "/instructors?status=invited")}
        </div>
      </Card>
      <Card title={courseText.dashboardTitle}>
        <div className="tiles">
          {tile(courseText.dashboardInReview, data?.courses.inReview, "/courses?status=IN_REVIEW")}
          {tile(courseText.dashboardPublished, data?.courses.published, "/courses?status=PUBLISHED")}
        </div>
      </Card>
    </>
  );
}
