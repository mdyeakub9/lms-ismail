import { z } from "zod";
import { COVER_LIMITS, VideoLinkSchema } from "./courses.ts";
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
  points: 600,
  teamText: 600,
  memberText: 400,
  /** All of it together, as JSON. */
  total: 30_000,
} as const;
const L = WEBSITE_TEXT_LIMITS;

export const MAX_SECTIONS = 20;
export const MAX_TEAM = 24;
/** What an uploaded photo of a team member may be (REQ-API-037). */
export const TEAM_PHOTO_LIMITS = { ...COVER_LIMITS, minWidth: 200, minHeight: 200 } as const;
export const MAX_ITEMS = { features: 6, steps: 6, stats: 4, testimonials: 6, faq: 12, subjects: 4, tour: 4, videos: 9, services: 4 } as const;

export const THEMES = ["green", "blue", "purple", "red", "teal"] as const;
export const BACKGROUNDS = ["white", "light", "dark"] as const;
export const BUTTON_TARGETS = ["register", "login", "services", "team", "courses", "notices", "about", "contact"] as const;
export const FEATURE_ICONS = ["book", "video", "clock", "star", "shield", "chat", "users", "award"] as const;
export const BANNER_LAYOUTS = ["arches", "photo", "centred"] as const;
/** Geometric line drawings behind a section (REQ-LND-019). */
export const PATTERNS = ["none", "stars", "rosettes", "petals", "arches"] as const;
/** The pages the menu and the footer can link to, in their order (REQ-LND-020). Home is always there. */
export const MENU_PAGES = ["services", "team", "courses", "notices", "about", "contact"] as const;
export type MenuPage = (typeof MENU_PAGES)[number];
/** The photos that come with the website. An admin picks one; no address can be typed in. */
export const WEBSITE_PHOTOS = ["deoband", "quran", "pen", "books", "library", "courtyard", "tiles", "iwan", "gate"] as const;
/** Small pictures of the Student portal, drawn by the website itself. */
export const TOUR_PICTURES = ["lesson", "progress", "payment", "phone"] as const;
export const COURSE_COUNTS = [3, 6, 9, 12] as const;
export type Theme = (typeof THEMES)[number];
export type Background = (typeof BACKGROUNDS)[number];
export type ButtonTarget = (typeof BUTTON_TARGETS)[number];
export type BannerLayout = (typeof BANNER_LAYOUTS)[number];
export type TourPicture = (typeof TOUR_PICTURES)[number];
export type Pattern = (typeof PATTERNS)[number];
export type WebsitePhoto = (typeof WEBSITE_PHOTOS)[number];
export type FeatureIcon = (typeof FEATURE_ICONS)[number];

/** Never a typed-in address, only one of our own pages. An empty label means no button. */
const button = z.strictObject({ label: singleLine(0, L.button), target: z.enum(BUTTON_TARGETS) });

const base = {
  /** Made by the editor; only tells the sections of one page apart. */
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  hidden: z.boolean(),
  background: z.enum(BACKGROUNDS),
  pattern: z.enum(PATTERNS),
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
    /** For the layout with arches: left, middle, right. */
    photos: z.tuple([z.enum(WEBSITE_PHOTOS), z.enum(WEBSITE_PHOTOS), z.enum(WEBSITE_PHOTOS)]),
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
  z.strictObject({
    ...base,
    type: z.literal("services"),
    text: singleLine(0, L.subtitle),
    items: z
      .array(
        z.strictObject({
          photo: z.enum(WEBSITE_PHOTOS),
          label: singleLine(0, L.badge),
          title: singleLine(1, L.itemTitle),
          text: singleLine(0, L.itemText),
          /** One point per line. */
          points: multiLine(L.points),
          button,
        }),
      )
      .max(MAX_ITEMS.services),
    /** Taking the services together. Left out while the title is empty. */
    together: z.strictObject({ title: singleLine(0, L.itemTitle), text: singleLine(0, L.itemText), button }),
  }),
  z.strictObject({ ...base, type: z.literal("cta"), text: singleLine(0, L.subtitle), photo: z.enum(["none", ...WEBSITE_PHOTOS]), button }),
]);
export type WebsiteSection = z.infer<typeof WebsiteSectionSchema>;
export type SectionType = WebsiteSection["type"];
export type SectionOf<T extends SectionType> = Extract<WebsiteSection, { type: T }>;

export const SECTION_TYPES = [
  "banner", "services", "subjects", "courses", "tour", "steps", "features", "faq", "cta", "notices", "about", "contact", "text",
  "stats", "testimonials", "videos",
] as const satisfies readonly SectionType[];
/** These show data that exists once, so a page has at most one of each. */
export const ONCE_ONLY: readonly SectionType[] = ["banner", "services", "courses", "notices", "about", "contact"];

const hasRepeats = (values: readonly string[]) => new Set(values).size !== values.length;

export const WebsiteContentSchema = z
  .strictObject({
    theme: z.enum(THEMES),
    siteName: singleLine(1, L.siteName),
    menu: z.strictObject({
      services: z.boolean(),
      team: z.boolean(),
      courses: z.boolean(),
      notices: z.boolean(),
      about: z.boolean(),
      contact: z.boolean(),
    }),
    footerText: singleLine(0, L.footerText),
    about: multiLine(L.about),
    /** The team page (REQ-LND-020). Public, so only what an admin typed in for it. */
    team: z.strictObject({
      text: multiLine(L.teamText),
      members: z
        .array(
          z.strictObject({
            name: singleLine(1, L.name),
            role: singleLine(0, L.name),
            text: singleLine(0, L.memberText),
            /** The ID of an uploaded photo; empty without one. */
            photo: z.union([z.literal(""), z.uuid()]),
          }),
        )
        .max(MAX_TEAM),
    }),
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
  siteName: "QawmianDakhil",
  menu: { services: true, team: true, courses: false, notices: false, about: false, contact: true },
  footerText: "Dakhil registration and online courses for Dakhil 2027 students.",
  about: "",
  team: { text: "", members: [] },
  contactEmail: "",
  contactPhone: "",
  contactAddress: "",
  seoTitle: "Dakhil 2027 registration and online course",
  seoDescription: "Dakhil registration, and video lessons for every Dakhil 2027 subject. Take one of them, or both together.",
  sections: [
    {
      id: "banner",
      type: "banner",
      hidden: false,
      background: "dark",
      pattern: "stars",
      badge: "For Dakhil 2027 students",
      title: "Dakhil registration and all your subjects, in one place",
      subtitle: "We help you with your registration and teach every subject in video lessons. Take one of them, or both together.",
      layout: "arches",
      photos: ["tiles", "deoband", "quran"],
      button: { label: "Buy our course", target: "courses" },
      secondButton: { label: "Register for Dakhil with us", target: "services" },
    },
    {
      id: "services",
      type: "services",
      hidden: false,
      background: "light",
      pattern: "arches",
      title: "What do you need for Dakhil 2027?",
      text: "Two services. Choose the one you need, or take both.",
      items: [
        {
          photo: "pen",
          label: "Service",
          title: "Dakhil registration",
          text: "We help you with your registration for the Dakhil exam 2027.",
          points: "Take it alone or with the course\nYou see the price before you pay\nPay with bKash",
          button: { label: "Start with registration", target: "register" },
        },
        {
          photo: "quran",
          label: "Course",
          title: "Dakhil-2027 course",
          text: "Arabic, Bangla, English, Mathematics, ICT and all your other subjects in one course.",
          points: "Video lessons, chapter by chapter\nWatch each lesson as often as you need\nStudy on your phone or computer",
          button: { label: "See the course", target: "courses" },
        },
      ],
      together: {
        title: "Take both together",
        text: "Your registration and all your subjects, from the same place and with one account.",
        button: { label: "Create your account", target: "register" },
      },
    },
    {
      id: "subjects",
      type: "subjects",
      hidden: false,
      background: "white",
      pattern: "petals",
      title: "Every subject in the Dakhil-2027 course",
      text: "The madrasa subjects and the general subjects of the Dakhil exam, for every group.",
      items: [
        { title: "Islamic subjects", subjects: "Quran Majid and Tajwid\nHadith Sharif\nAqaid and Fiqh\nArabic 1st Paper\nArabic 2nd Paper" },
        { title: "General subjects", subjects: "Bangla\nEnglish\nMathematics\nICT\nBangladesh and Global Studies" },
        { title: "Science", subjects: "Physics\nChemistry\nBiology\nHigher Mathematics" },
        { title: "Humanities and optional", subjects: "Islamic History\nCivics and Citizenship\nAgriculture\nHome Science" },
      ],
    },
    { id: "courses", type: "courses", hidden: false, background: "light", pattern: "none", title: "Look inside the course", count: 3 },
    {
      id: "tour",
      type: "tour",
      hidden: false,
      background: "white",
      pattern: "none",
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
      pattern: "none",
      title: "Hear it from students",
      text: "Students talk about how they study with us.",
      items: [],
    },
    {
      id: "steps",
      type: "steps",
      hidden: false,
      background: "light",
      pattern: "rosettes",
      title: "Start in four steps",
      items: [
        { title: "Create an account", text: "Your name, your email and a password." },
        { title: "Choose what you need", text: "The registration, the course, or both." },
        { title: "Pay with bKash", text: "Send the amount to the number shown there and give us the transaction ID." },
        { title: "Start", text: "We check your payment. Then your lessons open." },
      ],
    },
    {
      id: "faq",
      type: "faq",
      hidden: false,
      background: "white",
      pattern: "none",
      title: "Questions and answers",
      items: [
        { question: "Who is this for?", answer: "For students who sit the Dakhil exam in 2027." },
        { question: "Can I take only the registration, or only the course?", answer: "Yes. You can take one of them, or both together." },
        { question: "How do I pay?", answer: "With bKash. You see the price and the bKash number when you pay, and then send us the transaction ID." },
        { question: "Do I need a computer?", answer: "No. The lessons work in the browser of your phone, tablet or computer." },
        { question: "Can I watch a lesson again?", answer: "Yes. You can watch every lesson of your courses as often as you need." },
        { question: "When do my lessons open?", answer: "After you pay, we check the transaction ID. Your lessons open as soon as the payment is confirmed." },
      ],
    },
    { id: "notices", type: "notices", hidden: false, background: "light", pattern: "none", title: "Latest notices", count: 3 },
    { id: "about", type: "about", hidden: false, background: "white", pattern: "none", title: "About us" },
    { id: "contact", type: "contact", hidden: false, background: "light", pattern: "none", title: "Contact us" },
    {
      id: "cta",
      type: "cta",
      hidden: false,
      background: "dark",
      pattern: "stars",
      title: "Your Dakhil 2027 starts here",
      text: "Create your account now and choose the registration, the course, or both.",
      photo: "iwan",
      button: { label: "Create your account", target: "register" },
    },
  ],
};
