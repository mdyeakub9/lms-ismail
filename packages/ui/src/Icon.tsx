// Line icons drawn for the portals (REQ-GLB-010). 24 x 24, coloured by the text around them.
// Decorative only: a control that shows just an icon needs its own label (see IconButton).

const ICONS = {
  home: <><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500" /></>,
  teach: <><path d="M3 5h18v11H3zM8 20l4-4 4 4M7 9h6M7 12h4" /></>,
  book: <><path d="M12 6c-2-1.500-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14" /></>,
  shield: <><path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4" /></>,
  log: <><path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7M9 7h3" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.6-4.500 3.500-7 8-7s7.400 2.500 8 7" /></>,
  logout: <><path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  search: <><circle cx="11" cy="11" r="6.500" /><path d="M16 16l5 5" /></>,
  up: <><path d="M12 19V5M6 11l6-6 6 6" /></>,
  down: <><path d="M12 5v14M6 13l6 6 6-6" /></>,
  edit: <><path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></>,
  play: <><path d="M8 5l11 7-11 7z" /></>,
  check: <><path d="M5 12.500l4.500 4.500L19 7.500" /></>,
  upload: <><path d="M12 15V4M7 9l5-5 5 5M4 15v5h16v-5" /></>,
  next: <><path d="M9 5l7 7-7 7" /></>,
  back: <><path d="M15 5l-7 7 7 7" /></>,
  warn: <><path d="M12 4l9 16H3zM12 10v4M12 17v.5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.500v.5" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" /></>,
  bell: <><path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 22h4" /></>,
  grip: <><path d="M9 6v.01M15 6v.01M9 12v.01M15 12v.01M9 18v.01M15 18v.01" strokeWidth="3" /></>,
  video: <><path d="M3 6h12v12H3zM15 10l6-3v10l-6-3" /></>,
  wallet: <><path d="M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11v3M16 13.500h.01" /></>,
  // Website builder (REQ-ADM-032)
  eye: <><path d="M2 12c2.500-4.500 6-7 10-7s7.500 2.500 10 7c-2.500 4.500-6 7-10 7s-7.500-2.500-10-7z" /><circle cx="12" cy="12" r="3" /></>,
  hidden: <><path d="M2 12c2.500-4.500 6-7 10-7s7.500 2.500 10 7c-2.500 4.500-6 7-10 7s-7.500-2.500-10-7zM4 4l16 16" /></>,
  copy: <><path d="M8 8h12v12H8zM4 16V4h12" /></>,
  phone: <><path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z" /></>,
  star: <><path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1.100 5.900-5.300-2.900-5.300 2.900 1.100-5.900-4.300-4.100 5.900-.8z" /></>,
  steps: <><path d="M3 20h6v-5h6v-5h6V5" /></>,
  chart: <><path d="M5 20v-7M12 20V4M19 20v-10" /></>,
  chat: <><path d="M4 5h16v11h-8l-5 4v-4H4zM8 9h8M8 12h5" /></>,
  question: <><circle cx="12" cy="12" r="9" /><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 16.500v.5" /></>,
  cursor: <><path d="M5 4l14 6-6 2.500L10.500 19z" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2-.8-1.700 0-3 2-3H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10zM7.500 12v.01M10 7.500v.01M15 7.500v.01" /></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  footer: <><path d="M4 4h16v16H4zM4 15h16" /></>,
  mail: <><path d="M3 6h18v12H3zM3.500 7l8.500 6.500L20.500 7" /></>,
  lock: <><path d="M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3M12 14.500v2" /></>,
  close: <><path d="M6 6l12 12M18 6L6 18" /></>,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon-svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
