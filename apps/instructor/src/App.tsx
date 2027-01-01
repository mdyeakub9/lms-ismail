import { UuidSchema } from "@lms/shared";
import { Layout } from "./components/Layout.js";
import { text } from "./lib/messages.js";
import { match, useLocation } from "./lib/router.js";
import { useSession } from "./lib/session.js";
import { AccountPage } from "./pages/AccountPage.js";
import { CoursePage } from "./pages/CoursePage.js";
import { CoursesPage } from "./pages/CoursesPage.js";
import { LoginPage } from "./pages/LoginPage.js";
import { ForgotPasswordPage, TokenPasswordPage } from "./pages/PasswordPages.js";

// Instructor portal (REQ-INS-008 to 015, 090, 091). The pages only hide what the API
// already refuses; every rule is checked on the server.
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

  return <Layout>{route(path)}</Layout>;
}

function route(path: string) {
  if (path === "/") return <CoursesPage />;
  if (path === "/account") return <AccountPage />;
  const course = match("/courses/:id", path);
  if (course?.id && UuidSchema.safeParse(course.id).success) return <CoursePage key={course.id} id={course.id} />;
  return <p>{text.common.pageNotFound}</p>;
}
