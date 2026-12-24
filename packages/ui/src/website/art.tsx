import type { FeatureIcon } from "@lms/shared";
import { websiteLabels } from "./labels.ts";

// Drawings in the style of the approved design (feature 0004). Colours are
// attributes, not style="", because the website's CSP allows no inline styles.
// The variables come from the theme in website.css.

export function Mark() {
  return (
    <svg className="mark" width="36" height="36" viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="10" fill="var(--mid)" />
      <path d="M8 26V16a9 9 0 0 1 18 0v10z" fill="#F4B740" />
      <path d="M17 17c-2-1.400-4-1.800-6-1.800V24c2 0 4 .5 6 1.800 2-1.300 4-1.800 6-1.800v-8.800c-2 0-4 .4-6 1.800z" fill="#fff" />
      <path d="M17 17v8.800" stroke="var(--mid)" strokeWidth="1.300" />
    </svg>
  );
}

const arch = (x: number, y: number, w: number, h: number) => `M${x} ${y + h}V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y + h}z`;

export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="60 60 600 790" role="img" aria-label={websiteLabels.illustration}>
      <path d={arch(60, 90, 600, 760)} fill="var(--deep)" />
      <path d={arch(130, 170, 460, 680)} fill="var(--mid)" />
      <path d={arch(200, 250, 320, 600)} fill="#F9DFA3" />
      <circle cx="360" cy="470" r="86" fill="#F4B740" />
      <path d="M200 600c60-46 110-46 170-8s100 26 150-6v264H200z" fill="var(--tint)" />
      <path d="M200 668c70-30 130-18 180 4s100 14 140-6v184H200z" fill="var(--tint-dark)" />
      <path d="M60 760h600v90H60z" fill="var(--brand-dark)" />
      <path d="M360 712c-62-42-140-52-226-46v128c86-6 164 6 226 46z" fill="#fff" />
      <path d="M360 712c62-42 140-52 226-46v128c-86-6-164 6-226 46z" fill="#E9EFEA" />
      <path d="M134 794c86-6 164 6 226 46 62-40 140-52 226-46v14c-86-6-164 6-226 42-62-36-140-48-226-42z" fill="#F4B740" />
      <path d="M360 712v128" stroke="#B9C9C0" strokeWidth="3" />
      <path
        d="M166 696c60 0 112 10 160 34M166 724c60 0 112 10 160 34M166 752c44 0 80 5 116 17M554 696c-60 0-112 10-160 34M554 724c-60 0-112 10-160 34M554 752c-44 0-80 5-116 17"
        stroke="#A9BDB2"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

const PALETTES = [
  ["#0E5A4A", "#157060", "#7DB79F", "#F4B740"],
  ["#F9DFA3", "#F4B740", "#D98B2B", "#0E5A4A"],
  ["#1D4A80", "#2F67A8", "#9CC0EA", "#F9DFA3"],
  ["#F3CFC5", "#E08E78", "#B9503A", "#FFFFFF"],
  ["#D5EBE1", "#7DB79F", "#0E5A4A", "#F4B740"],
  ["#43367F", "#6354AD", "#B9AFE6", "#F9DFA3"],
] as const;

/** A drawn cover, always the same one for the same course. Nothing is uploaded or stored. */
export function Cover({ id }: { id: string }) {
  const seed = [...id].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 9973, 7);
  const [ground, back, front, sun] = PALETTES[seed % PALETTES.length] ?? PALETTES[0];
  const shapes = [
    <g key="arches">
      <path d={arch(40, 20, 130, 150)} fill={back} />
      <path d={arch(66, 46, 78, 130)} fill={front} />
      <path d={arch(210, 50, 110, 120)} fill={back} />
      <circle cx="265" cy="108" r="26" fill={sun} />
    </g>,
    <g key="peaks">
      <path d="M0 132L90 30l90 102z" fill={back} />
      <path d="M120 132l80-74 80 74z" fill={front} />
      <circle cx="296" cy="42" r="22" fill={sun} />
    </g>,
    <g key="hills">
      <path d="M0 96c60-40 110-40 170-6s120 26 190-14v60H0z" fill={back} />
      <path d="M0 116c70-24 130-14 190 0s120 6 170-10v30H0z" fill={front} />
      <circle cx="80" cy="44" r="20" fill={sun} />
    </g>,
  ];
  return (
    <svg className="cover" viewBox="0 0 360 132" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="360" height="132" fill={ground} />
      {shapes[Math.floor(seed / PALETTES.length) % shapes.length]}
    </svg>
  );
}

const ICONS = {
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z",
  play: "M8 5l11 7-11 7z",
  search: "M17.500 11a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0zM16 16l5 5",
  mail: "M3 5h18v14H3zM3 7l9 7 9-7",
  phone: "M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z",
  pin: "M12 21c5-5.500 7-9 7-12a7 7 0 0 0-14 0c0 3 2 6.500 7 12zM14.500 9a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z",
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
    <svg className="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}
