import { steadyIndex } from "./display.js";

// The mark and the course photos of the shared look (REQ-GLB-010). Part of the
// code: nothing is uploaded or loaded from another site.

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg className="icon-svg" width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
      <defs>
        <linearGradient id="mark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#12936c" />
          <stop offset="1" stopColor="#0a5a45" />
        </linearGradient>
      </defs>
      <rect width="34" height="34" rx="9.5" fill="url(#mark-fill)" />
      <path d="M8 26V16a9 9 0 0 1 18 0v10z" fill="#f4b740" />
      <path d="M17 17c-2-1.400-4-1.800-6-1.800V24c2 0 4 .5 6 1.800 2-1.300 4-1.800 6-1.800v-8.800c-2 0-4 .4-6 1.800z" fill="#fff" />
      <path d="M17 17v8.800" stroke="#0a5a45" strokeWidth="1.300" />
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
