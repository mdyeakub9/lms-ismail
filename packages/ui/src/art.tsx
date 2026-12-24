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

/** Eight-pointed stars in a quiet grid behind the login drawing. */
function StarPattern() {
  return (
    <svg className="auth-pattern" width="100%" height="100%" aria-hidden="true">
      <defs>
        <pattern id="auth-stars" width="96" height="96" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#fff" strokeWidth="1.200">
            <path d="M30 30h36v36H30z" />
            <path d="M48 22.500L73.500 48 48 73.500 22.500 48z" />
            <path d="M48 0v22.500M48 73.500V96M0 48h22.500M73.500 48H96" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#auth-stars)" />
    </svg>
  );
}

function Lantern({ x, drop }: { x: number; drop: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d={`M0 -600V${drop}`} stroke="#f4b740" strokeWidth="2.500" opacity="0.7" />
      <g transform={`translate(0 ${drop})`}>
        <circle cy="26" r="46" fill="#f4b740" opacity="0.14" />
        <path d="M-9 0h18l5 9h-28z" fill="#d98b2b" />
        <path d="M-16 9h32l5 20-10 18h-22l-10-18z" fill="#f9dfa3" />
        <path d="M-5 9h10l3 20-4 18h-8l-4-18z" fill="#f4b740" />
        <path d="M-12 47h24v6h-24z" fill="#d98b2b" />
        <path d="M0 53v9" stroke="#d98b2b" strokeWidth="3" strokeLinecap="round" />
      </g>
    </g>
  );
}

/** An open book under an arch at sunrise, beside the login forms. It is always shown whole. */
export function LoginArt() {
  return (
    <>
      <StarPattern />
      <svg className="auth-scene" viewBox="0 0 640 680" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <linearGradient id="auth-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fbe9c0" />
            <stop offset="1" stopColor="#f6cf7c" />
          </linearGradient>
          <clipPath id="auth-window"><path d={arch(170, 90, 300, 480)} /></clipPath>
        </defs>

        <Lantern x={72} drop={118} />
        <Lantern x={568} drop={168} />

        <path d={arch(122, 42, 396, 548)} fill="#fff" opacity="0.07" />
        <path d={arch(146, 66, 348, 524)} fill="#1b7a68" />
        <path d={arch(170, 90, 300, 480)} fill="url(#auth-sky)" />
        <g clipPath="url(#auth-window)">
          <circle cx="320" cy="300" r="122" fill="#fff" opacity="0.28" />
          <circle cx="320" cy="300" r="92" fill="#fff" opacity="0.32" />
          <circle cx="320" cy="300" r="62" fill="#f4b740" />
          <path d="M214 196q9-9 18 0q9-9 18 0M392 168q7-7 14 0q7-7 14 0" fill="none" stroke="#0e5a4a" strokeWidth="3" strokeLinecap="round" />
          <path d="M150 380c60-50 110-46 170-14s110 20 170-22v260H150z" fill="#a9d1bd" />
          <path d="M150 420c70-34 120-20 180 4s100 14 160-16v200H150z" fill="#6fae95" />
          <path d="M150 474c60-22 110-14 170 6s110 12 170-6v140H150z" fill="#3e8b73" />
        </g>

        <ellipse cx="320" cy="622" rx="286" ry="22" fill="#052b23" opacity="0.45" />

        {/* A small pile of books and a plant */}
        <path d="M48 590h116a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H48z" fill="#e08e78" />
        <path d="M48 596h108v18H48z" fill="#fdf6ec" />
        <path d="M60 560h98v30H66a6 6 0 0 1-6-6z" fill="#f4b740" />
        <path d="M72 566h86v18H72z" fill="#fdf6ec" />
        <path d="M518 572h72l-9 44a5 5 0 0 1-5 4h-44a5 5 0 0 1-5-4z" fill="#e08e78" />
        <path d="M512 562h84v14h-84z" fill="#f0a994" />
        <path d="M554 562c-4-40-30-54-50-56 0 30 18 52 50 56zM554 562c2-52 26-72 48-78 6 38-12 70-48 78z" fill="#7db79f" />
        <path d="M554 562c-12-46-4-78 8-98 18 28 16 68-8 98z" fill="#a9d1bd" />

        {/* The open book */}
        <path d="M128 600c76-8 142 0 192 32 50-32 116-40 192-32v14c-76-8-138 2-192 34-54-32-116-42-192-34z" fill="#d98b2b" />
        <path d="M320 508c-52-36-118-44-190-38v130c72-6 138 2 190 36z" fill="#fff" />
        <path d="M320 508c52-36 118-44 190-38v130c-72-6-138 2-190 36z" fill="#f1f5f2" />
        <path d="M320 508c-18-12-37-21-58-27v128c21 6 40 15 58 27z" fill="#0e5a4a" opacity="0.05" />
        <path d="M320 508v128" stroke="#c6d3cc" strokeWidth="2.500" />
        <path
          d="M158 500c50-1 92 7 130 26M158 526c50-1 92 7 130 26M158 552c36 0 66 4 94 13M482 500c-50-1-92 7-130 26M482 526c-50-1-92 7-130 26M482 552c-36 0-66 4-94 13"
          stroke="#b4c6bc"
          strokeWidth="4.500"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M420 471v62l12-10 12 11v-63z" fill="#f4b740" />
      </svg>
    </>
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
