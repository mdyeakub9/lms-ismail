import type { SectionType } from "@lms/shared";

/** Texts a new section starts with, for the admin to change (REQ-ADM-032). They are content, not labels of this portal. */
export const starterText = {
  titles: {
    banner: "Learn at your own pace",
    subjects: "Your subjects",
    courses: "Newest courses",
    tour: "How you learn here",
    notices: "Latest notices",
    about: "About us",
    contact: "Contact us",
    text: "A title for your text",
    features: "Why learn with us",
    steps: "How it works",
    stats: "In numbers",
    testimonials: "What students say",
    videos: "Hear it from students",
    faq: "Questions and answers",
    cta: "Ready to start?",
  } satisfies Record<SectionType, string>,
  register: "Create your account",
  text: "Write your text here.",
  groupTitle: "A group of subjects",
  subjects: "First subject\nSecond subject",
  itemTitle: "An advantage",
  itemText: "Say it in one or two sentences.",
  stepTitle: "A step",
  stats: ["Students", "Courses", "Teachers"],
  quote: "What the student said.",
  name: "Name of the student",
  question: "A question that students often ask?",
  answer: "The answer.",
};
