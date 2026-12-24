/** Fixed texts of the shared website parts. In one place, so the preview in the Admin portal says what the website says. */
export const websiteLabels = {
  courses: "Courses",
  notices: "Notices",
  about: "About",
  contact: "Contact",
  login: "Log in",
  register: "Register",
  mainNav: "Main",
  footerNav: "Footer",
  allCourses: "See all courses",
  allNotices: "See all notices",
  readMore: "Read more",
  by: (name: string) => `By ${name}`,
  lessons: (n: number) => (n === 1 ? "1 lesson" : `${n} lessons`),
  email: "Email",
  phone: "Phone",
  address: "Address",
  illustration: "An open book under a row of arches at sunrise",
};

export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
