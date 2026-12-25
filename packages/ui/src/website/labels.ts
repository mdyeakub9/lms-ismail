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
  playVideo: (name: string) => `Play the video of ${name}`,
  videoOf: (name: string) => `Video of ${name}`,
  close: "Close",
  photoOf: "Darul Uloom Deoband, with its white domes above the gardens",
  photos: "Photos:",
  /** Texts inside the small pictures of the Student portal. Examples, hidden from screen readers. */
  picture: {
    course: "Mathematics",
    chapter: "Chapter 3 · Algebra",
    lessons: ["Sets and functions", "Algebraic expressions", "Linear equations", "Factorisation"],
    board: "2x + 3 = 11",
    watched: "Watched",
    now: "Up next",
    done: "4 of 10 lessons",
    subjects: [["Quran Majid and Tajwid", 80], ["Arabic 1st Paper", 55], ["Mathematics", 40], ["Physics", 25]] as const,
    percent: (n: number) => `${n}%`,
    pay: "Pay for Mathematics",
    method: "Mobile banking",
    transaction: "Transaction ID",
    transactionValue: "9K7A2B4C1D",
    send: "Send",
    confirmed: "Payment confirmed",
    opened: "Your lessons are open.",
    resume: "Continue lesson",
  },
};

export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
