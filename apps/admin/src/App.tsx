import { UuidSchema } from "@lms/shared";
import { Layout } from "./components/Layout.js";
import { text } from "./lib/messages.js";
import { match, useLocation } from "./lib/router.js";
import { useSession } from "./lib/session.js";
import { AccountPage } from "./pages/AccountPage.js";
import { AuditLogPage } from "./pages/AuditLogPage.js";
import { CoursePage } from "./pages/CoursePage.js";
import { CoursesPage } from "./pages/CoursesPage.js";
import { DashboardPage } from "./pages/DashboardPage.js";
import { ImportPage } from "./pages/ImportPage.js";
import { LoginPage } from "./pages/LoginPage.js";
import { NoticesPage } from "./pages/NoticesPage.js";
import { ForgotPasswordPage, TokenPasswordPage } from "./pages/PasswordPages.js";
import { PaymentDetailPage } from "./pages/PaymentDetailPage.js";
import { PaymentMethodsPage } from "./pages/PaymentMethodsPage.js";
import { PaymentsPage } from "./pages/PaymentsPage.js";
import { RegistrationDetailPage } from "./pages/RegistrationDetailPage.js";
import { RegistrationsPage } from "./pages/RegistrationsPage.js";
import { SubjectPage } from "./pages/SubjectPage.js";
import { UserDetailPage } from "./pages/UserDetailPage.js";
import { UsersPage } from "./pages/UsersPage.js";
import { WebsitePage } from "./pages/WebsitePage.js";
import { isRolePage } from "./pages/roles.js";

// Admin portal (REQ-ADM-012 to 023, 030, 031, 040 to 044, 090 to 092, 080, 081). The pages only hide what the API already
// refuses; every rule is checked on the server.
export function App() {
  const { state } = useSession();
  const { path } = useLocation();

  // Pages reached from email links work with or without a login.
  if (path === "/reset-password") return <TokenPasswordPage mode="reset" />;
  if (path === "/set-password") return <TokenPasswordPage mode="set" />;

  if (state.status === "loading") return <main className="loading-page"><p className="muted">{text.common.loading}</p></main>;
  if (state.status === "out") {
    if (path === "/forgot-password") return <ForgotPasswordPage />;
    return <LoginPage idle={state.reason === "idle"} />;
  }

  const superAdmin = state.me.role === "SUPER_ADMIN";
  return <Layout>{route(path, superAdmin)}</Layout>;
}

function route(path: string, superAdmin: boolean) {
  if (path === "/") return <DashboardPage />;
  if (path === "/account") return <AccountPage />;
  if (path === "/students/import") return <ImportPage />;
  if (path === "/audit-log" && superAdmin) return <AuditLogPage />;
  if (path === "/courses") return <CoursesPage />;
  const course = match("/courses/:id", path);
  if (course?.id && UuidSchema.safeParse(course.id).success) return <CoursePage key={course.id} id={course.id} />;
  const subject = match("/courses/:id/subjects/:subjectId", path);
  if (subject?.id && subject.subjectId && UuidSchema.safeParse(subject.id).success && UuidSchema.safeParse(subject.subjectId).success) {
    return <SubjectPage key={subject.subjectId} courseId={subject.id} id={subject.subjectId} />;
  }
  if (path === "/payments") return <PaymentsPage />;
  if (path === "/payments/methods") return <PaymentMethodsPage canEdit={superAdmin} />;
  const payment = match("/payments/:id", path);
  if (payment?.id && UuidSchema.safeParse(payment.id).success) return <PaymentDetailPage key={payment.id} id={payment.id} />;
  if (path === "/registrations") return <RegistrationsPage />;
  const registration = match("/registrations/:id", path);
  if (registration?.id && UuidSchema.safeParse(registration.id).success) {
    return <RegistrationDetailPage key={registration.id} id={registration.id} />;
  }

  if (path === "/website") return <WebsitePage />;
  if (path === "/notices") return <NoticesPage />;

  const list = match("/:page", path);
  if (list?.page && isRolePage(list.page) && (list.page !== "admins" || superAdmin)) {
    return <UsersPage key={list.page} page={list.page} />;
  }
  const detail = match("/:page/:id", path);
  if (detail?.page && detail.id && isRolePage(detail.page) && (detail.page !== "admins" || superAdmin)) {
    return <UserDetailPage key={detail.id} page={detail.page} id={detail.id} />;
  }
  return <p>{text.common.pageNotFound}</p>;
}
