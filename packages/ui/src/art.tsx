import { useState } from "react";
import { PHOTOS } from "./photos/covers.js";
import { steadyIndex } from "./steady.js";

// The mark and the course photos of the shared look (REQ-GLB-010). The photos are
// part of the code; only an own cover picture comes from our file storage (REQ-API-072).

/** Two turned squares: the eight-pointed star of Islamic patterns. */
const STAR = "M10 6h20a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z";

/** The mark: an open book on a star; with the dot it is also a person who reads. */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg className="icon-svg" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d={STAR} fill="#0b7355" />
      <path d={STAR} fill="#0b7355" transform="rotate(45 20 20)" />
      <path d="M19 17.600c-2.300-1.700-4.900-2.400-7.800-2.400v11.600c2.900 0 5.500.8 7.800 2.500zM21 17.600c2.300-1.700 4.900-2.400 7.800-2.400v11.600c-2.900 0-5.500.8-7.800 2.500z" fill="#fff" />
      <circle cx="20" cy="11.400" r="2.900" fill="#f4b740" />
    </svg>
  );
}

/** Mark and name. The name is part of the logo and the same in every portal. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <div className="brand">
      <BrandMark size={size} />
      <span>Qawmian<span className="brand-2">Dakhil</span></span>
    </div>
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
