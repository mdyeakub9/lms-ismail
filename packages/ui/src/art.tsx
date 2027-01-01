import { useState } from "react";
import { PHOTOS } from "./photos/covers.js";
import { steadyIndex } from "./steady.js";

// The mark and the course photos of the shared look (REQ-GLB-010). The photos are
// part of the code; only an own cover picture comes from our file storage (REQ-API-072).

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

/**
 * The course's own picture (`url`), or a photo picked from the course ID, so a
 * course always keeps the same one. A picture that cannot be loaded leaves a plain cover.
 */
export function CoverPhoto({ seed, url = null }: { seed: string; url?: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (url && url === failed) return <div className="cover-photo" aria-hidden="true" />;
  if (url) return <img className="cover-photo" src={url} alt="" onError={() => setFailed(url)} />;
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
