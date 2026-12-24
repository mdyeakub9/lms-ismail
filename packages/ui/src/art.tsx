import { steadyIndex } from "./display.js";

// Drawings for the shared look (REQ-GLB-010). Part of the code: nothing is
// uploaded or loaded from another site.

const arch = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y + h}V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y + h}z`;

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
