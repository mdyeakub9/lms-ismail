import { UuidSchema } from "@lms/shared";
import { useEffect } from "react";
import { Layout } from "./components/Layout.js";
import { text } from "./lib/messages.js";
import { match, navigate, useLocation } from "./lib/router.js";
import { useSession } from "./lib/session.js";
import { AccountPage } from "./pages/AccountPage.js";
import { CatalogPage } from "./pages/CatalogPage.js";
import { CoursePage } from "./pages/CoursePage.js";
import { LessonPage } from "./pages/LessonPage.js";
import { LoginPage } from "./pages/LoginPage.js";
import { MyCoursesPage } from "./pages/MyCoursesPage.js";
import { ForgotPasswordPage, TokenPasswordPage } from "./pages/PasswordPages.js";
import { MyPaymentsPage } from "./pages/MyPaymentsPage.js";
import { PayPage } from "./pages/PayPage.js";
import { RegistrationPage } from "./pages/RegistrationPage.js";
import { RegisterPage, ResendVerificationPage, VerifyEmailPage } from "./pages/RegisterPages.js";
import { SubjectPage } from "./pages/SubjectPage.js";

// Student portal (REQ-STU-010 to 015, 040, 041, 090, 080). The pages only hide what the API
// already refuses; every rule is checked on the server.
export function App() {
  const { state } = useSession();
  const { path } = useLocation();

  // Pages reached from email links work with or without a login.
  if (path === "/verify-email") return <VerifyEmailPage />;
  if (path === "/reset-password") return <TokenPasswordPage mode="reset" />;
  if (path === "/set-password") return <TokenPasswordPage mode="set" />;

  if (state.status === "loading") return <main className="loading-page"><p className="muted">{text.common.loading}</p></main>;
  if (state.status === "out") {
    if (path === "/register") return <RegisterPage />;
    if (path === "/resend-confirmation") return <ResendVerificationPage />;
    if (path === "/forgot-password") return <ForgotPasswordPage />;
    // The address stays as it is, so the page the student asked for opens after the login (REQ-STU-010).
    return <LoginPage />;
  }

  // A lesson takes the whole window, without the side menu (REQ-STU-014).
  const lesson = match("/courses/:courseId/lessons/:lessonId", path);
  if (isId(lesson?.courseId) && isId(lesson.lessonId)) {
    return <LessonPage key={lesson.lessonId} courseId={lesson.courseId} lessonId={lesson.lessonId} />;
  }

  return <Layout>{route(path)}</Layout>;
}

const isId = (id: string | undefined): id is string => UuidSchema.safeParse(id).success;

const LOGGED_OUT_PAGES = ["/login", "/register", "/resend-confirmation", "/forgot-password"];

function route(path: string) {
  if (path === "/") return <MyCoursesPage />;
  if (path === "/catalog") return <CatalogPage />;
  if (path === "/registration") return <RegistrationPage />;
  if (path === "/payments") return <MyPaymentsPage />;
  if (path === "/account") return <AccountPage />;
  if (LOGGED_OUT_PAGES.includes(path)) return <GoHome />;
  const course = match("/courses/:id", path);
  if (isId(course?.id)) return <CoursePage key={course.id} id={course.id} />;
  const subject = match("/courses/:id/subjects/:subjectId", path);
  if (isId(subject?.id) && isId(subject.subjectId)) return <SubjectPage key={subject.subjectId} courseId={subject.id} id={subject.subjectId} />;
  const pay = match("/courses/:id/pay", path);
  if (isId(pay?.id)) return <PayPage key={pay.id} id={pay.id} />;
  return <p>{text.common.pageNotFound}</p>;
}

function GoHome() {
  useEffect(() => navigate("/", { replace: true }), []);
  return null;
}
