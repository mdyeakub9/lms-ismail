import type { FeatureIcon } from "@lms/shared";

// The mark and the line icons of the website. Colours are attributes, not
// style="", because the website's CSP allows no inline styles. The variables
// come from the theme in website.css.

// The same shape as BrandMark of the portals (REQ-GLB-010), in the colour of the theme.
const STAR = "M10 6h20a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z";

export function Mark() {
  return (
    <svg className="mark" width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
      <path d={STAR} fill="var(--brand)" />
      <path d={STAR} fill="var(--brand)" transform="rotate(45 20 20)" />
      <path d="M19 17.600c-2.300-1.700-4.900-2.400-7.800-2.400v11.600c2.900 0 5.500.8 7.800 2.500zM21 17.600c2.300-1.700 4.900-2.400 7.800-2.400v11.600c-2.900 0-5.500.8-7.800 2.500z" fill="#fff" />
      <circle cx="20" cy="11.400" r="2.900" fill="#f4b740" />
    </svg>
  );
}

const ICONS = {
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z",
  play: "M8 5l11 7-11 7z",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  search: "M17.500 11a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0zM16 16l5 5",
  mail: "M3 5h18v14H3zM3 7l9 7 9-7",
  phone: "M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z",
  pin: "M12 21c5-5.500 7-9 7-12a7 7 0 0 0-14 0c0 3 2 6.500 7 12zM14.500 9a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.500l4.500 4.500L19 7.500",
  arrow: "M5 12h14M13 6l6 6-6 6",
  // Advantages (REQ-ADM-032)
  book: "M12 6c-2-1.500-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14",
  video: "M3 6h12v12H3zM15 10l6-3v10l-6-3",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7v5l3.500 2",
  star: "M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1.100 5.900-5.300-2.900-5.300 2.900 1.100-5.900-4.300-4.100 5.900-.8z",
  shield: "M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4",
  chat: "M4 5h16v11h-8l-5 4v-4H4zM8 9h8M8 12h5",
  users: "M12.500 8a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0zM2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500",
  award: "M18 9a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM8.500 14L7 21l5-2.500L17 21l-1.500-7",
} as const satisfies Record<FeatureIcon, string> & Record<string, string>;

export type WebsiteIconName = keyof typeof ICONS;

export function Icon({ name }: { name: WebsiteIconName }) {
  return (
    <svg className="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}
