import { z } from "zod";
import { VideoLinkSchema } from "./courses.ts";
import { multiLine, singleLine } from "./text.ts";

// What the public website shows: settings plus the sections of the home page
// (REQ-API-030, 033; REQ-ADM-030, 032). Plain text only: it is never rendered as HTML.

export const WEBSITE_TEXT_LIMITS = {
  siteName: 60,
  footerText: 200,
  about: 5000,
  contactPhone: 30,
  contactAddress: 300,
  seoTitle: 70,
  seoDescription: 160,
  noticeTitle: 150,
  noticeBody: 5000,
  /** Sections */
  bannerTitle: 120,
  badge: 60,
  subtitle: 300,
  button: 40,
  title: 120,
  text: 3000,
  itemTitle: 100,
  itemText: 400,
  value: 20,
  quote: 500,
  name: 80,
  question: 200,
  answer: 1000,
  subjects: 800,
  /** All of it together, as JSON. */
  total: 30_000,
} as const;
const L = WEBSITE_TEXT_LIMITS;

export const MAX_SECTIONS = 20;
export const MAX_ITEMS = { features: 6, steps: 6, stats: 4, testimonials: 6, faq: 12, subjects: 4, tour: 4, videos: 9 } as const;

export const THEMES = ["green", "blue", "purple", "red", "teal"] as const;
export const BACKGROUNDS = ["white", "light", "dark"] as const;
export const BUTTON_TARGETS = ["register", "login", "courses", "notices", "about", "contact"] as const;
export const FEATURE_ICONS = ["book", "video", "clock", "star", "shield", "chat", "users", "award"] as const;
export const BANNER_LAYOUTS = ["photo", "centred"] as const;
/** Small pictures of the Student portal, drawn by the website itself. */
export const TOUR_PICTURES = ["lesson", "progress", "payment", "phone"] as const;
export const COURSE_COUNTS = [3, 6, 9, 12] as const;
export type Theme = (typeof THEMES)[number];
export type Background = (typeof BACKGROUNDS)[number];
export type ButtonTarget = (typeof BUTTON_TARGETS)[number];
export type BannerLayout = (typeof BANNER_LAYOUTS)[number];
export type TourPicture = (typeof TOUR_PICTURES)[number];
export type FeatureIcon = (typeof FEATURE_ICONS)[number];

/** Never a typed-in address, only one of our own pages. An empty label means no button. */
const button = z.strictObject({ label: singleLine(0, L.button), target: z.enum(BUTTON_TARGETS) });

const base = {
  /** Made by the editor; only tells the sections of one page apart. */
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  hidden: z.boolean(),
  background: z.enum(BACKGROUNDS),
  title: singleLine(1, L.title),
};

export const WebsiteSectionSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...base,
    type: z.literal("banner"),
    title: singleLine(1, L.bannerTitle),
    subtitle: singleLine(0, L.subtitle),
    /** A short line above the title, for example the exam year. */
    badge: singleLine(0, L.badge),
    layout: z.enum(BANNER_LAYOUTS),
    button,
    secondButton: button,
  }),
  z.strictObject({ ...base, type: z.literal("courses"), count: z.literal(COURSE_COUNTS) }),
  z.strictObject({ ...base, type: z.literal("notices"), count: z.number().int().min(1).max(10) }),
  z.strictObject({ ...base, type: z.literal("about") }),
  z.strictObject({ ...base, type: z.literal("contact") }),
  z.strictObject({ ...base, type: z.literal("text"), text: multiLine(L.text), button }),
  z.strictObject({
    ...base,
    type: z.literal("features"),
    items: z
      .array(z.strictObject({ icon: z.enum(FEATURE_ICONS), title: singleLine(1, L.itemTitle), text: singleLine(0, L.itemText) }))
      .max(MAX_ITEMS.features),
  }),
  z.strictObject({
    ...base,
    type: z.literal("steps"),
    items: z.array(z.strictObject({ title: singleLine(1, L.itemTitle), text: singleLine(0, L.itemText) })).max(MAX_ITEMS.steps),
  }),
  z.strictObject({
    ...base,
    type: z.literal("stats"),
    items: z.array(z.strictObject({ value: singleLine(1, L.value), label: singleLine(1, L.itemTitle) })).max(MAX_ITEMS.stats),
  }),
  z.strictObject({
    ...base,
    type: z.literal("testimonials"),
    items: z
      .array(z.strictObject({ quote: singleLine(1, L.quote), name: singleLine(1, L.name), detail: singleLine(0, L.name) }))
      .max(MAX_ITEMS.testimonials),
  }),
  z.strictObject({
    ...base,
    type: z.literal("faq"),
    items: z.array(z.strictObject({ question: singleLine(1, L.question), answer: multiLine(L.answer).refine((s) => s.length > 0) })).max(MAX_ITEMS.faq),
  }),
  z.strictObject({
    ...base,
    type: z.literal("subjects"),
    text: singleLine(0, L.subtitle),
    /** One subject per line. */
    items: z.array(z.strictObject({ title: singleLine(1, L.itemTitle), subjects: multiLine(L.subjects) })).max(MAX_ITEMS.subjects),
  }),
  z.strictObject({
    ...base,
    type: z.literal("tour"),
    text: singleLine(0, L.subtitle),
    items: z
      .array(z.strictObject({ picture: z.enum(TOUR_PICTURES), title: singleLine(1, L.itemTitle), text: singleLine(0, L.itemText) }))
      .max(MAX_ITEMS.tour),
  }),
  z.strictObject({
    ...base,
    type: z.literal("videos"),
    text: singleLine(0, L.subtitle),
    /** Students talking about the courses. A pasted YouTube link becomes the video ID. */
    items: z.array(z.strictObject({ video: VideoLinkSchema, name: singleLine(1, L.name), detail: singleLine(0, L.name) })).max(MAX_ITEMS.videos),
  }),
  z.strictObject({ ...base, type: z.literal("cta"), text: singleLine(0, L.subtitle), button }),
]);
export type WebsiteSection = z.infer<typeof WebsiteSectionSchema>;
export type SectionType = WebsiteSection["type"];
export type SectionOf<T extends SectionType> = Extract<WebsiteSection, { type: T }>;

export const SECTION_TYPES = [
  "banner", "subjects", "courses", "tour", "steps", "features", "faq", "cta", "notices", "about", "contact", "text",
  "stats", "testimonials", "videos",
] as const satisfies readonly SectionType[];
/** These show data that exists once, so a page has at most one of each. */
export const ONCE_ONLY: readonly SectionType[] = ["banner", "courses", "notices", "about", "contact"];

const hasRepeats = (values: readonly string[]) => new Set(values).size !== values.length;

export const WebsiteContentSchema = z
  .strictObject({
    theme: z.enum(THEMES),
    siteName: singleLine(1, L.siteName),
    /** Page links in the menu and the footer. */
    menu: z.strictObject({ courses: z.boolean(), notices: z.boolean(), about: z.boolean(), contact: z.boolean() }),
    footerText: singleLine(0, L.footerText),
    about: multiLine(L.about),
    contactEmail: z.union([z.literal(""), z.string().trim().max(254).pipe(z.email())]),
    /** Digits, spaces and + ( ) - only, so it is safe in a "tel:" link. */
    contactPhone: z.union([z.literal(""), z.string().trim().max(L.contactPhone).regex(/^\+?[0-9][0-9 ()-]{3,}$/)]),
    contactAddress: multiLine(L.contactAddress),
    seoTitle: singleLine(1, L.seoTitle),
    seoDescription: singleLine(0, L.seoDescription),
    sections: z
      .array(WebsiteSectionSchema)
      .max(MAX_SECTIONS)
      .refine((all) => !hasRepeats(all.map((s) => s.id)))
      .refine((all) => !hasRepeats(all.map((s) => s.type).filter((type) => ONCE_ONLY.includes(type)))),
  })
  .refine((content) => JSON.stringify(content).length <= L.total, { path: ["total"] });
export type WebsiteContent = z.infer<typeof WebsiteContentSchema>;

/**
 * The page shown until an admin publishes their own (REQ-LND-008, 017). It is for
 * the Dakhil 2027 students, and makes no claim about numbers, results or opinions.
 */
export const DEFAULT_WEBSITE_CONTENT: WebsiteContent = {
  theme: "green",
  siteName: "LMS",
  menu: { courses: true, notices: true, about: true, contact: true },
  footerText: "Online courses for Dakhil 2027 students.",
  about: "",
  contactEmail: "",
  contactPhone: "",
  contactAddress: "",
  seoTitle: "Dakhil 2027 online courses",
  seoDescription: "Video lessons for every Dakhil 2027 subject, from Quran Majid to Higher Mathematics.",
  sections: [
    {
      id: "banner",
      type: "banner",
      hidden: false,
      background: "white",
      badge: "For Dakhil 2027 students",
      title: "All your Dakhil subjects, taught lesson by lesson",
      subtitle: "Video lessons for all your subjects, from Quran Majid to Higher Mathematics. Watch at home, as often as you need.",
      layout: "photo",
      button: { label: "Create your account", target: "register" },
      secondButton: { label: "See the courses", target: "courses" },
    },
    {
      id: "subjects",
      type: "subjects",
      hidden: false,
      background: "white",
      title: "All your subjects in one place",
      text: "The madrasa subjects and the general subjects of the Dakhil exam, for every group.",
      items: [
        { title: "Islamic subjects", subjects: "Quran Majid and Tajwid\nHadith Sharif\nAqaid and Fiqh\nArabic 1st Paper\nArabic 2nd Paper" },
        { title: "General subjects", subjects: "Bangla\nEnglish\nMathematics\nICT\nBangladesh and Global Studies" },
        { title: "Science", subjects: "Physics\nChemistry\nBiology\nHigher Mathematics" },
        { title: "Humanities and optional", subjects: "Islamic History\nCivics and Citizenship\nAgriculture\nHome Science" },
      ],
    },
    { id: "courses", type: "courses", hidden: false, background: "light", title: "Newest courses", count: 6 },
    {
      id: "tour",
      type: "tour",
      hidden: false,
      background: "white",
      title: "Made for studying at home",
      text: "Everything you need for a subject is on one page.",
      items: [
        {
          picture: "lesson",
          title: "Lessons in the right order",
          text: "Each course goes chapter by chapter. The next lesson is always one click away.",
        },
        { picture: "progress", title: "See how far you have come", text: "Mark a lesson as done and watch every subject fill up." },
        { picture: "phone", title: "Works on your phone", text: "No app to install. Open the website and carry on where you stopped." },
      ],
    },
    {
      id: "videos",
      type: "videos",
      hidden: false,
      background: "white",
      title: "Hear it from students",
      text: "Students talk about how they study with us.",
      items: [],
    },
    {
      id: "steps",
      type: "steps",
      hidden: false,
      background: "light",
      title: "Start in four steps",
      items: [
        { title: "Create an account", text: "Your name, your email and a password." },
        { title: "Choose a course", text: "See every chapter and lesson title before you decide." },
        { title: "Pay for it", text: "Follow the payment steps and send us the transaction ID." },
        { title: "Start learning", text: "Your lessons open once we have confirmed the payment." },
      ],
    },
    {
      id: "faq",
      type: "faq",
      hidden: false,
      background: "white",
      title: "Questions and answers",
      items: [
        { question: "Who are the courses for?", answer: "For students who sit the Dakhil exam in 2027." },
        { question: "Do I need a computer?", answer: "No. The lessons work in the browser of your phone, tablet or computer." },
        { question: "Can I watch a lesson again?", answer: "Yes. You can watch every lesson of your courses as often as you need." },
        { question: "When do my lessons open?", answer: "After you pay, we check the transaction ID. Your lessons open as soon as the payment is confirmed." },
      ],
    },
    { id: "notices", type: "notices", hidden: false, background: "light", title: "Latest notices", count: 3 },
    { id: "about", type: "about", hidden: false, background: "white", title: "About us" },
    { id: "contact", type: "contact", hidden: false, background: "light", title: "Contact us" },
    {
      id: "cta",
      type: "cta",
      hidden: false,
      background: "dark",
      title: "Start your Dakhil preparation today",
      text: "Create an account, look around, and choose your first subject.",
      button: { label: "Create your account", target: "register" },
    },
  ],
};
