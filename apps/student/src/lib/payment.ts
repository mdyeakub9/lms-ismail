import type { StudentPayment } from "@lms/shared";
import { text } from "./messages.js";

type Bought = Pick<StudentPayment, "course" | "registrationAmountMinor">;

/** What a payment was for, e.g. "Dakhil-2027 + Dakhil registration" (REQ-STU-080). */
export function boughtText({ course, registrationAmountMinor }: Bought): string {
  return [...(course ? [course.title] : []), ...(registrationAmountMinor === null ? [] : [text.registration.name])].join(" + ");
}

/** The page where the same things can be paid for again. */
export function payAgainPath({ course, registrationAmountMinor }: Bought): string {
  if (!course) return "/registration";
  return `/courses/${course.id}/pay${registrationAmountMinor === null ? "" : "?registration=1"}`;
}
