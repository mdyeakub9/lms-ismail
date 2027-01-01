import { formatMoney } from "@lms/shared";
import { formatDay, websiteLabels } from "@lms/ui/website";

// All fixed text of the website (REQ-GLB-009). The texts admins can change
// come from the API (REQ-ADM-030, 032). `websiteLabels` are the ones the
// preview in the Admin portal shows too.
export const t = {
  ...websiteLabels,
  skip: "Skip to content",
  coursesIntro: "Find a course, look at what it covers, then enroll to start.",
  search: "Search",
  searchLabel: "Search by course title",
  clearSearch: "Clear search",
  results: (n: number, q: string) => `${n === 1 ? "1 course" : `${n} courses`} for “${q}”`,
  noCourses: "No courses are open yet. Please come back soon.",
  noResults: "No course has that in its title. Try a shorter word.",
  noNotices: "There are no notices right now.",
  sections: (n: number) => (n === 1 ? "1 section" : `${n} sections`),
  aboutCourse: "About this course",
  contents: "What you will learn",
  instructor: (n: number) => (n === 1 ? "Instructor" : "Instructors"),
  moreNames: (n: number) => `and ${n} more`,
  subjects: (n: number) => `${n} subjects`,
  comingSoon: "Lessons coming soon.",
  price: "Price",
  free: "Free",
  enroll: "Enroll in this course",
  locked: "Lessons open after you enroll. You need a student account.",
  noLessons: "No lessons in this section yet.",
  noticesIntro: "News and announcements.",
  aboutTitle: (site: string) => `About ${site}`,
  teamIntro: "The people behind your courses and your registration.",
  contactIntro: "Reach us in any of these ways.",
  pagination: "Pages",
  previous: "Previous",
  next: "Next",
  page: (page: number, pages: number) => `Page ${page} of ${pages}`,
  notFoundTitle: "This page does not exist",
  notFound: "The link may be old, or the page is no longer published.",
  unavailableTitle: "This page cannot be shown right now",
  unavailable: "Please try again in a few minutes.",
  retry: "Try again",
  goHome: "Go to the home page",
};

/** Null when the price is not set, so the page shows no price at all (REQ-LND-010). */
export function priceText(priceMinor: number | null, currency: string): string | null {
  if (priceMinor === null) return null;
  return priceMinor === 0 ? t.free : formatMoney(priceMinor, currency);
}

export const formatDate = formatDay;
