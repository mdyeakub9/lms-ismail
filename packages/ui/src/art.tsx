import { steadyIndex } from "./display.js";

// The mark and the course photos of the shared look (REQ-GLB-010). Part of the
// code: nothing is uploaded or loaded from another site.

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg className="icon-svg" width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="10" fill="#0e5a4a" />
      <path d="M8 26V16a9 9 0 0 1 18 0v10z" fill="#f4b740" />
      <path d="M17 17c-2-1.400-4-1.800-6-1.800V24c2 0 4 .5 6 1.800 2-1.300 4-1.800 6-1.800v-8.800c-2 0-4 .4-6 1.800z" fill="#fff" />
      <path d="M17 17v8.800" stroke="#0e5a4a" strokeWidth="1.300" />
    </svg>
  );
}

const arch = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y + h}V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y + h}z`;

/** An open book under arches at sunrise, beside the login forms. */
export function LoginArt() {
  return (
    <svg viewBox="0 0 720 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect width="720" height="900" fill="#0e5a4a" />
      <path d={arch(60, 90, 600, 900)} fill="#0c4f41" />
      <path d={arch(130, 170, 460, 800)} fill="#157060" />
      <path d={arch(200, 250, 320, 700)} fill="#f9dfa3" />
      <circle cx="360" cy="470" r="86" fill="#f4b740" />
      <path d="M200 600c60-46 110-46 170-8s100 26 150-6v314H200z" fill="#7db79f" />
      <path d="M200 668c70-30 130-18 180 4s100 14 140-6v234H200z" fill="#3e8b73" />
      <path d="M60 760h600v140H60z" fill="#0a4438" />
      <path d="M0 800h720v100H0z" fill="#083a30" />
      <path d="M360 712c-62-42-140-52-226-46v128c86-6 164 6 226 46z" fill="#fff" />
      <path d="M360 712c62-42 140-52 226-46v128c-86-6-164 6-226 46z" fill="#e9efea" />
      <path d="M134 794c86-6 164 6 226 46 62-40 140-52 226-46v16c-86-6-164 8-226 48-62-40-140-54-226-48z" fill="#f4b740" />
      <path d="M360 712v128" stroke="#b9c9c0" strokeWidth="3" />
      <path
        d="M166 696c60 0 112 10 160 34M166 724c60 0 112 10 160 34M166 752c44 0 80 5 116 17M554 696c-60 0-112 10-160 34M554 724c-60 0-112 10-160 34M554 752c-44 0-80 5-116 17"
        stroke="#a9bdb2"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

type Palette = { ground: string; far: string; near: string; sun: string };

const PALETTES: readonly Palette[] = [
  { ground: "#0e5a4a", far: "#157060", near: "#7db79f", sun: "#f4b740" },
  { ground: "#f9dfa3", far: "#f4b740", near: "#d98b2b", sun: "#0e5a4a" },
  { ground: "#1d4a80", far: "#2f67a8", near: "#9cc0ea", sun: "#f9dfa3" },
  { ground: "#f3cfc5", far: "#e08e78", near: "#b9503a", sun: "#ffffff" },
  { ground: "#d5ebe1", far: "#7db79f", near: "#0e5a4a", sun: "#f4b740" },
  { ground: "#43367f", far: "#6354ad", near: "#b9afe6", sun: "#f9dfa3" },
];

/** A course cover picked from the course ID, so a course always keeps the same one. */
export function Cover({ seed }: { seed: string }) {
  const pick = steadyIndex(seed, PALETTES.length * 3);
  const c = PALETTES[pick % PALETTES.length] as Palette;
  const scene = Math.floor(pick / PALETTES.length);
  return (
    <svg className="cover" viewBox="0 0 360 132" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="360" height="132" fill={c.ground} />
      {scene === 0 ? (
        <>
          <path d={arch(40, 20, 130, 150)} fill={c.far} />
          <path d={arch(66, 46, 78, 130)} fill={c.near} />
          <path d={arch(210, 50, 110, 120)} fill={c.far} />
          <circle cx="265" cy="108" r="26" fill={c.sun} />
        </>
      ) : scene === 1 ? (
        <>
          <path d="M0 132L90 30l90 102z" fill={c.far} />
          <path d="M120 132l80-74 80 74z" fill={c.near} />
          <circle cx="296" cy="42" r="22" fill={c.sun} />
        </>
      ) : (
        <>
          <circle cx="80" cy="44" r="20" fill={c.sun} />
          <path d="M0 96c60-40 110-40 170-6s120 26 190-14v60H0z" fill={c.far} />
          <path d="M0 116c70-24 130-14 190 0s120 6 170-10v30H0z" fill={c.near} />
        </>
      )}
    </svg>
  );
}

/** The course photos in styles.css (.photo-0 …), in order; see photos/CREDITS.md. */
const PHOTOS = [
  { by: "Rui Ornelas", href: "https://www.flickr.com/photos/fotos_dos_ornelas/15333680915" },
  { by: "sizumaru", href: "https://www.flickr.com/photos/sizumaru/4893909573" },
  { by: "Francisco Anzola", href: "https://www.flickr.com/photos/fran001/18716762465" },
  { by: "Cofrin Library", href: "https://www.flickr.com/photos/cofrin_library/4093454459" },
  { by: "Arian Zwegers", href: "https://www.flickr.com/photos/azwegers/6234380319" },
  { by: "Maureen", href: "https://www.flickr.com/photos/amerune/588708366" },
];

/** A course photo picked from the course ID, so a course always keeps the same one. */
export function CoverPhoto({ seed }: { seed: string }) {
  return <div className={`cover-photo photo-${steadyIndex(seed, PHOTOS.length)}`} aria-hidden="true" />;
}

/** Names the photographers of the covers on a page, as the photos' licence asks. */
export function PhotoCredits({ label, seeds }: { label: string; seeds: readonly string[] }) {
  const shown = new Set(seeds.map((seed) => steadyIndex(seed, PHOTOS.length)));
  const credits = PHOTOS.filter((_, index) => shown.has(index));
  if (credits.length === 0) return null;
  return (
    <p className="photo-credits">
      {label}{" "}
      {credits.map((credit) => (
        <span key={credit.href}>
          <a href={credit.href} target="_blank" rel="noreferrer">{credit.by}</a>,{" "}
        </span>
      ))}
      <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noreferrer">CC BY 2.0</a>
    </p>
  );
}
