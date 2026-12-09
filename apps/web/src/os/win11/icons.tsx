/* Original icon set drawn in a Fluent-like style. */
import type { ReactNode, SVGProps } from 'react';

// ---------------- monochrome UI glyphs (16x16, currentColor) ----------------
const GLYPHS: Record<string, ReactNode> = {
  back: <path d="M13 8H3.5M7.5 4 3.5 8l4 4" />,
  forward: <path d="M3 8h9.5M8.5 4l4 4-4 4" />,
  up: <path d="M8 13V3.5M4 7.5l4-4 4 4" />,
  refresh: <path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5v3h-3" />,
  search: (
    <>
      <circle cx="6.8" cy="6.8" r="4.3" />
      <path d="m10 10 3.8 3.8" />
    </>
  ),
  close: <path d="m3.5 3.5 9 9m0-9-9 9" />,
  min: <path d="M3 8h10" />,
  max: <rect x="3.5" y="3.5" width="9" height="9" rx="1.2" />,
  restore: (
    <>
      <rect x="3" y="5" width="8" height="8" rx="1.2" />
      <path d="M5.5 3h6.3A1.2 1.2 0 0 1 13 4.2v6.3" />
    </>
  ),
  chevronDown: <path d="m4 6 4 4 4-4" />,
  chevronUp: <path d="m4 10 4-4 4 4" />,
  chevronRight: <path d="m6 4 4 4-4 4" />,
  chevronLeft: <path d="m10 4-4 4 4 4" />,
  cut: (
    <>
      <circle cx="4.5" cy="11.5" r="2" />
      <circle cx="11.5" cy="11.5" r="2" />
      <path d="M5.8 10 11 2.5M10.2 10 5 2.5" />
    </>
  ),
  copy: (
    <>
      <rect x="5" y="5" width="8.5" height="9" rx="1.5" />
      <path d="M3 10.5V3.6C3 2.7 3.7 2 4.6 2h5.9" />
    </>
  ),
  paste: (
    <>
      <path d="M5.5 3H4.2C3.5 3 3 3.5 3 4.2v8.6c0 .7.5 1.2 1.2 1.2h7.6c.7 0 1.2-.5 1.2-1.2V4.2c0-.7-.5-1.2-1.2-1.2h-1.3" />
      <rect x="5.5" y="1.8" width="5" height="2.6" rx="1" />
    </>
  ),
  rename: (
    <>
      <path d="M2.5 5.5h7M2.5 10.5h4" />
      <path d="m12.2 6.3 1.5 1.5-5 5-2 .5.5-2z" />
    </>
  ),
  delete: (
    <path d="M2.5 4h11M6 4V2.8c0-.4.3-.8.8-.8h2.4c.5 0 .8.4.8.8V4M4 4l.7 9c0 .6.5 1 1.1 1h4.4c.6 0 1-.4 1.1-1L12 4M6.7 6.5v5M9.3 6.5v5" />
  ),
  share: <path d="M9.5 2.5 13.5 6l-4 3.5V7.5C6 7.5 4 9 2.5 12c.5-4 2.5-6.5 7-7z" />,
  sort: <path d="M4.5 2.5v11m0 0L2 11m2.5 2.5L7 11M11.5 13.5v-11m0 0L9 5m2.5-2.5L14 5" />,
  view: (
    <>
      <rect x="2" y="2" width="5" height="5" rx="1" />
      <rect x="9" y="2" width="5" height="5" rx="1" />
      <rect x="2" y="9" width="5" height="5" rx="1" />
      <rect x="9" y="9" width="5" height="5" rx="1" />
    </>
  ),
  list: <path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.5M2.5 8h.5M2.5 12h.5" />,
  details: <path d="M2.5 3.5h11M2.5 6.5h11M2.5 9.5h11M2.5 12.5h11" />,
  plus: <path d="M8 2.5v11M2.5 8h11" />,
  more: (
    <>
      <circle cx="3.5" cy="8" r=".6" />
      <circle cx="8" cy="8" r=".6" />
      <circle cx="12.5" cy="8" r=".6" />
    </>
  ),
  check: <path d="m3 8.5 3 3 7-7" />,
  wifi: (
    <>
      <path d="M1.5 6a9.5 9.5 0 0 1 13 0M3.8 8.4a6.2 6.2 0 0 1 8.4 0M6 10.8a3 3 0 0 1 4 0" />
      <circle cx="8" cy="13" r=".5" />
    </>
  ),
  volume: (
    <>
      <path d="M2 6h2.5L8 3v10l-3.5-3H2z" />
      <path d="M10.5 5.5a3.5 3.5 0 0 1 0 5M12.3 3.7a6 6 0 0 1 0 8.6" />
    </>
  ),
  mute: (
    <>
      <path d="M2 6h2.5L8 3v10l-3.5-3H2z" />
      <path d="m10.5 6 4 4m0-4-4 4" />
    </>
  ),
  battery: (
    <>
      <rect x="1.5" y="4.5" width="11.5" height="7" rx="1.5" />
      <path d="M14.5 6.8v2.4" />
      <rect x="3" y="6" width="7" height="4" rx=".5" fill="currentColor" stroke="none" />
    </>
  ),
  bluetooth: <path d="m4.5 5 7 6-3.5 3V2l3.5 3-7 6" />,
  airplane: <path d="M8 1.5c.7 0 1 .8 1 1.5v3.3l5 3v1.4l-5-1.5v3l1.5 1.1v1.2L8 14.7l-2.5.8v-1.2L7 13.2v-3L2 11.7v-1.4l5-3V3c0-.7.3-1.5 1-1.5z" />,
  moon: <path d="M13 9.8A5.5 5.5 0 0 1 6.2 3a5.5 5.5 0 1 0 6.8 6.8z" />,
  sun: (
    <>
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1" />
    </>
  ),
  accessibility: (
    <>
      <circle cx="8" cy="3" r="1.3" />
      <path d="M3 5.5 8 6.5l5-1M8 6.5V10m0 0-2.5 4.5M8 10l2.5 4.5" />
    </>
  ),
  battSaver: <path d="M9 1.5 4 9h4l-1 5.5L12 7H8z" />,
  power: <path d="M8 1.5V8M4.6 3.7a5.5 5.5 0 1 0 6.8 0" />,
  lock: (
    <>
      <rect x="3" y="7" width="10" height="7.5" rx="1.5" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" />
    </>
  ),
  sleep: <path d="M13 9.8A5.5 5.5 0 0 1 6.2 3a5.5 5.5 0 1 0 6.8 6.8z" />,
  restart: <path d="M13.5 8A5.5 5.5 0 1 1 11.6 3.8M13.5 1.8v3h-3" />,
  bell: <path d="M4 11.5V7a4 4 0 0 1 8 0v4.5l1.3 1.5H2.7zM6.5 13.5a1.5 1.5 0 0 0 3 0" />,
  bellOff: <path d="M4 11.5V7a4 4 0 0 1 8 0v4.5l1.3 1.5H2.7zM6.5 13.5a1.5 1.5 0 0 0 3 0M2 2l12 12" />,
  home: <path d="M2.5 7.5 8 2.5l5.5 5M4 6.5V13.5h3v-4h2v4h3v-7" />,
  pin: <path d="m9.5 2 4.5 4.5-2.5.8-2.3 2.3.3 2.9-1.3 1.3-2.5-2.5L3 14l-.2-.2L6.4 10 3.9 7.5l1.3-1.3 2.9.3 2.3-2.3z" />,
  unpin: <path d="m9.5 2 4.5 4.5-2.5.8-2.3 2.3.3 2.9-1.3 1.3-2.5-2.5L3 14l-.2-.2L6.4 10 3.9 7.5l1.3-1.3 2.9.3 2.3-2.3zM2 2l12 12" />,
  open: <path d="M9 2.5h4.5V7M13.5 2.5 7.5 8.5M12 9.5v3c0 .6-.4 1-1 1H3.5c-.6 0-1-.4-1-1V5c0-.6.4-1 1-1h3" />,
  props: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 7.2v4M8 5v.2" />
    </>
  ),
  terminal: (
    <>
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
      <path d="m4 6 2 2-2 2M7.5 10.5h4" />
    </>
  ),
  brush: <path d="M13.5 2.5 7 9M7 9c-1.5-.5-3 .3-3 2 0 1.2-.6 2-1.5 2.5 3.5.5 5.5-1 5.5-3z" />,
  undo: <path d="M5.5 3 2.5 6l3 3M2.5 6h7a4 4 0 0 1 0 8H7" />,
  redo: <path d="M10.5 3l3 3-3 3M13.5 6h-7a4 4 0 0 0 0 8H9" />,
  pencil: <path d="m11 2.5 2.5 2.5L5 13.5l-3 .5.5-3z" />,
  eraser: <path d="M6 14h7.5M2.8 9.7 9.3 3.2a1 1 0 0 1 1.4 0l2.1 2.1a1 1 0 0 1 0 1.4L6.5 13 4 13 2.8 11.1a1 1 0 0 1 0-1.4zM5.5 6.5l4 4" />,
  bucket: <path d="M3 7.5 8 2.5l5 5-5 5zM3 7.5h10M13.5 10.5s1 1.3 1 2a1 1 0 0 1-2 0c0-.7 1-2 1-2z" />,
  line: <path d="m2.5 13.5 11-11" />,
  rect: <rect x="2.5" y="4" width="11" height="8" rx=".5" />,
  ellipse: <ellipse cx="8" cy="8" rx="6" ry="4.5" />,
  text: <path d="M3 3.5h10M8 3.5v10M6 13.5h4" />,
  picker: <path d="m10.5 2.5 3 3-1.5 1.5-3-3zM9 4l3 3-6.5 6.5H2.5v-3z" />,
  zoomIn: (
    <>
      <circle cx="6.8" cy="6.8" r="4.3" />
      <path d="m10 10 3.8 3.8M6.8 5v3.6M5 6.8h3.6" />
    </>
  ),
  zoomOut: (
    <>
      <circle cx="6.8" cy="6.8" r="4.3" />
      <path d="m10 10 3.8 3.8M5 6.8h3.6" />
    </>
  ),
  rotate: <path d="M12.5 8A4.5 4.5 0 1 1 8 3.5h3M9.5 1.5l2 2-2 2" />,
  image: (
    <>
      <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
      <circle cx="10.5" cy="5.8" r="1.2" />
      <path d="m2 11 3.5-3.5 5 5" />
    </>
  ),
  restoreItem: <path d="M3 8a5 5 0 1 0 1.5-3.6M3 2.5v3h3" />,
  emptyBin: <path d="M2.5 4h11M6 4V2.8c0-.4.3-.8.8-.8h2.4c.5 0 .8.4.8.8V4M4 4l.7 9c0 .6.5 1 1.1 1h4.4c.6 0 1-.4 1.1-1L12 4" />,
  newFolder: (
    <>
      <path d="M1.5 4c0-.6.4-1 1-1h3.3l1.4 1.5h6.3c.6 0 1 .4 1 1V12c0 .6-.4 1-1 1h-11c-.6 0-1-.4-1-1z" />
      <path d="M8 7v4M6 9h4" />
    </>
  ),
  newFile: (
    <>
      <path d="M9 1.5H4.5c-.6 0-1 .4-1 1v11c0 .6.4 1 1 1h7c.6 0 1-.4 1-1V5z" />
      <path d="M9 1.5V5h3.5M8 8v4M6 10h4" />
    </>
  ),
  fullscreen: <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" />,
  wallpaper: (
    <>
      <rect x="1.5" y="2.5" width="13" height="10" rx="1.5" />
      <path d="m1.5 10 4-3.5 3 2.5 2-1.5 4 3" />
    </>
  ),
  display: (
    <>
      <rect x="1.5" y="2.5" width="13" height="8.5" rx="1" />
      <path d="M5.5 14h5M8 11v3" />
    </>
  ),
  palette: (
    <>
      <path d="M8 1.5a6.5 6.5 0 0 0 0 13c1 0 1.5-.6 1.5-1.3 0-1.2-1-1.2-1-2.2 0-.8.6-1.3 1.4-1.3h1.6a3 3 0 0 0 3-3C14.5 4 11.6 1.5 8 1.5z" />
      <circle cx="4.8" cy="7" r=".7" />
      <circle cx="7" cy="4.5" r=".7" />
      <circle cx="10.3" cy="5" r=".7" />
    </>
  ),
  taskbar: (
    <>
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
      <path d="M1.5 10.5h13M6 12h4" />
    </>
  ),
  apps: (
    <>
      <rect x="2" y="2" width="5" height="5" rx="1" />
      <rect x="9" y="2" width="5" height="5" rx="1" />
      <rect x="2" y="9" width="5" height="5" rx="1" />
      <circle cx="11.5" cy="11.5" r="2.5" />
    </>
  ),
  person: (
    <>
      <circle cx="8" cy="5" r="3" />
      <path d="M2.5 14.5c.5-3 2.7-4.5 5.5-4.5s5 1.5 5.5 4.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="8" cy="8" r="6.3" />
      <path d="M8 4.5V8l2.5 1.5" />
    </>
  ),
  globe: (
    <>
      <circle cx="8" cy="8" r="6.3" />
      <path d="M1.7 8h12.6M8 1.7c2 2 2 10.6 0 12.6M8 1.7c-2 2-2 10.6 0 12.6" />
    </>
  ),
  system: (
    <>
      <rect x="1.5" y="2.5" width="13" height="8.5" rx="1" />
      <path d="M5.5 14h5" />
    </>
  ),
  storage: (
    <>
      <rect x="1.5" y="4" width="13" height="8" rx="1.5" />
      <path d="M11 8h1" />
    </>
  ),
  info: (
    <>
      <circle cx="8" cy="8" r="6.3" />
      <path d="M8 7.2v4M8 5v.2" />
    </>
  ),
  warning: <path d="M8 2 1.5 13.5h13zM8 6.5v3.5M8 11.8v.2" />,
  error: (
    <>
      <circle cx="8" cy="8" r="6.3" />
      <path d="m5.5 5.5 5 5m0-5-5 5" />
    </>
  ),
  cloud: <path d="M4.5 12.5a3 3 0 0 1-.3-6 4 4 0 0 1 7.6-.8 3.3 3.3 0 0 1-.3 6.8z" />,
  cloudOff: <path d="M4.5 12.5a3 3 0 0 1-.3-6 4 4 0 0 1 7.6-.8 3.3 3.3 0 0 1-.3 6.8zM2 2l12 12" />,
  edit: <path d="m11 2.5 2.5 2.5L5 13.5l-3 .5.5-3z" />,
  font: <path d="M2.5 13.5 6.5 2.5h1l4 11M4 9.5h6" />,
  wrap: <path d="M2.5 4h11M2.5 8h9a2 2 0 0 1 0 4H8m1.5-1.5L8 12l1.5 1.5M2.5 12h3" />,
  history: (
    <>
      <path d="M2.5 8A5.5 5.5 0 1 0 4.1 4.1M2.5 2.5v2.5H5" />
      <path d="M8 5v3l2 1.5" />
    </>
  ),
  menu: <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />,
  settings: (
    <>
      <circle cx="8" cy="8" r="2.2" />
      <path d="M6.9 1.5h2.2l.4 1.8 1.2.6 1.6-1 1.5 1.5-1 1.6.5 1.2 1.9.4v2.2l-1.9.4-.5 1.2 1 1.6-1.5 1.5-1.6-1-1.2.5-.4 1.9H6.9l-.4-1.9-1.2-.5-1.6 1-1.5-1.5 1-1.6-.5-1.2-1.9-.4V6.9l1.9-.4.5-1.2-1-1.6 1.5-1.5 1.6 1 1.2-.6z" />
    </>
  ),
  bars: <path d="M3 13V9M6.3 13V5M9.7 13V7M13 13V3" />,
};

export function Glyph({
  name,
  size = 16,
  weight = 1.15,
  ...rest
}: { name: keyof typeof GLYPHS | string; size?: number; weight?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {GLYPHS[name] ?? GLYPHS.info}
    </svg>
  );
}

// ---------------- colorful app / file icons (48x48 viewBox) ----------------
type IconFn = (size: number) => ReactNode;

const svg = (size: number, body: ReactNode, vb = 48) => (
  <svg width={size} height={size} viewBox={`0 0 ${vb} ${vb}`} aria-hidden>
    {body}
  </svg>
);

export const StartLogo = ({ size = 24 }: { size?: number }) =>
  svg(
    size,
    <>
      <defs>
        <linearGradient id="w11s" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#30a6f8" />
          <stop offset="1" stopColor="#0a68d8" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="19" height="19" rx="1.5" fill="url(#w11s)" />
      <rect x="25" y="4" width="19" height="19" rx="1.5" fill="url(#w11s)" />
      <rect x="4" y="25" width="19" height="19" rx="1.5" fill="url(#w11s)" />
      <rect x="25" y="25" width="19" height="19" rx="1.5" fill="url(#w11s)" />
    </>,
  );

export const FolderIcon: IconFn = (s) =>
  svg(
    s,
    <>
      <path d="M4 11c0-1.7 1.3-3 3-3h10.2c.8 0 1.6.3 2.1.9L22 12h19c1.7 0 3 1.3 3 3v22c0 1.7-1.3 3-3 3H7c-1.7 0-3-1.3-3-3z" fill="#e8a91d" />
      <path d="M4 17c0-1.7 1.3-3 3-3h34c1.7 0 3 1.3 3 3v20c0 1.7-1.3 3-3 3H7c-1.7 0-3-1.3-3-3z" fill="url(#fold)" />
      <defs>
        <linearGradient id="fold" x1="24" y1="14" x2="24" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffd769" />
          <stop offset="1" stopColor="#f5bd2c" />
        </linearGradient>
      </defs>
    </>,
  );

const folderWith = (badge: ReactNode): IconFn => (s) =>
  svg(
    s,
    <>
      <path d="M4 11c0-1.7 1.3-3 3-3h10.2c.8 0 1.6.3 2.1.9L22 12h19c1.7 0 3 1.3 3 3v22c0 1.7-1.3 3-3 3H7c-1.7 0-3-1.3-3-3z" fill="#e8a91d" />
      <path d="M4 17c0-1.7 1.3-3 3-3h34c1.7 0 3 1.3 3 3v20c0 1.7-1.3 3-3 3H7c-1.7 0-3-1.3-3-3z" fill="#ffcf4d" />
      <g transform="translate(14 18)">{badge}</g>
    </>,
  );

export const SpecialFolderIcons: Record<string, IconFn> = {
  desktop: (s) =>
    svg(
      s,
      <>
        <rect x="4" y="8" width="40" height="27" rx="3" fill="#2f86e6" />
        <rect x="6.5" y="10.5" width="35" height="22" rx="1.5" fill="url(#dsk)" />
        <rect x="18" y="35" width="12" height="5" fill="#9aa7b8" />
        <rect x="13" y="39" width="22" height="3" rx="1.5" fill="#c3ccd8" />
        <defs>
          <linearGradient id="dsk" x1="6" y1="10" x2="42" y2="33" gradientUnits="userSpaceOnUse">
            <stop stopColor="#7cc4ff" />
            <stop offset="1" stopColor="#1f6fd1" />
          </linearGradient>
        </defs>
      </>,
    ),
  documents: folderWith(
    <>
      <rect x="4" y="0" width="13" height="17" rx="1.5" fill="#fff" />
      <path d="M7 5h7M7 8.5h7M7 12h5" stroke="#5b8fd8" strokeWidth="1.5" strokeLinecap="round" />
    </>,
  ),
  downloads: folderWith(
    <path d="M10 1v11m0 0-4.5-4.5M10 12l4.5-4.5M4 16h12" stroke="#1d6fd6" strokeWidth="2.4" strokeLinecap="round" fill="none" />,
  ),
  pictures: folderWith(
    <>
      <rect x="1" y="1" width="18" height="15" rx="2" fill="#3a9bea" />
      <path d="m1 13 6-6 5 5 3-2 4 4v.5c0 1-.9 1.5-2 1.5H3c-1.1 0-2-.5-2-1.5z" fill="#1d6a2f" />
      <circle cx="14" cy="5.5" r="2" fill="#ffe680" />
    </>,
  ),
  music: folderWith(<path d="M8 14V3l9-2v11M8 14a2.5 2.5 0 1 1-2.5-2.5H8zm9-2a2.5 2.5 0 1 1-2.5-2.5H17z" fill="#e5487b" />),
  videos: folderWith(
    <>
      <rect x="1" y="2" width="18" height="13" rx="2" fill="#7b4ee8" />
      <path d="m8 5.5 5 3-5 3z" fill="#fff" />
    </>,
  ),
};

export const FileTextIcon: IconFn = (s) =>
  svg(
    s,
    <>
      <path d="M11 4h18l10 10v28c0 1.1-.9 2-2 2H11c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" fill="#fff" stroke="#b8c2d0" />
      <path d="M29 4v8c0 1.1.9 2 2 2h8" fill="#e2e8f0" stroke="#b8c2d0" />
      <path d="M15 21h17M15 26h17M15 31h17M15 36h11" stroke="#8796ab" strokeWidth="1.6" strokeLinecap="round" />
    </>,
  );

export const FileGenericIcon: IconFn = (s) =>
  svg(
    s,
    <>
      <path d="M11 4h18l10 10v28c0 1.1-.9 2-2 2H11c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" fill="#fff" stroke="#b8c2d0" />
      <path d="M29 4v8c0 1.1.9 2 2 2h8" fill="#e2e8f0" stroke="#b8c2d0" />
    </>,
  );

export const FileCodeIcon: IconFn = (s) =>
  svg(
    s,
    <>
      <path d="M11 4h18l10 10v28c0 1.1-.9 2-2 2H11c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" fill="#fff" stroke="#b8c2d0" />
      <path d="M29 4v8c0 1.1.9 2 2 2h8" fill="#e2e8f0" stroke="#b8c2d0" />
      <path d="m20 23-5 5 5 5M28 23l5 5-5 5" stroke="#6d5dd3" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>,
  );

export const FileImageIcon: IconFn = (s) =>
  svg(
    s,
    <>
      <path d="M11 4h18l10 10v28c0 1.1-.9 2-2 2H11c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" fill="#fff" stroke="#b8c2d0" />
      <path d="M29 4v8c0 1.1.9 2 2 2h8" fill="#e2e8f0" stroke="#b8c2d0" />
      <rect x="14" y="20" width="20" height="17" rx="2" fill="#3a9bea" />
      <path d="m14 33 6-6 5 5 3-2 6 5v.5c0 .8-.7 1.5-1.5 1.5h-17c-.8 0-1.5-.7-1.5-1.5z" fill="#1d6a2f" />
      <circle cx="29" cy="24.5" r="2" fill="#ffe680" />
    </>,
  );

export const ThumbIcon = ({ src, size }: { src: string; size: number }) => (
  <div
    style={{
      width: size,
      height: size,
      display: 'grid',
      placeItems: 'center',
    }}
  >
    <img
      src={src}
      alt=""
      draggable={false}
      style={{
        maxWidth: size,
        maxHeight: size * 0.82,
        borderRadius: 2,
        boxShadow: '0 1px 3px rgba(0,0,0,.35)',
        background: '#fff',
      }}
    />
  </div>
);

// ---- app icons ----
export const AppIcons: Record<string, IconFn> = {
  explorer: (s) =>
    svg(
      s,
      <>
        <path d="M4 11c0-1.7 1.3-3 3-3h10.2c.8 0 1.6.3 2.1.9L22 12h19c1.7 0 3 1.3 3 3v22c0 1.7-1.3 3-3 3H7c-1.7 0-3-1.3-3-3z" fill="#e8a91d" />
        <path d="M4 17c0-1.7 1.3-3 3-3h34c1.7 0 3 1.3 3 3v20c0 1.7-1.3 3-3 3H7c-1.7 0-3-1.3-3-3z" fill="#ffcf4d" />
        <rect x="4" y="30" width="40" height="10" rx="0" fill="#2b88d8" />
        <path d="M4 30h40v7c0 1.7-1.3 3-3 3H7c-1.7 0-3-1.3-3-3z" fill="#1f7ad1" />
      </>,
    ),
  notepad: (s) =>
    svg(
      s,
      <>
        <rect x="9" y="7" width="30" height="36" rx="3.5" fill="url(#npg)" />
        <rect x="9" y="7" width="30" height="8" rx="3.5" fill="#1b5fbf" />
        <rect x="9" y="11" width="30" height="4" fill="#1b5fbf" />
        <path d="M15 4v7M21 4v7M27 4v7M33 4v7" stroke="#9fb7d9" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M15 22h18M15 28h18M15 34h12" stroke="#7aa6e6" strokeWidth="2" strokeLinecap="round" />
        <defs>
          <linearGradient id="npg" x1="9" y1="7" x2="39" y2="43" gradientUnits="userSpaceOnUse">
            <stop stopColor="#f4f8ff" />
            <stop offset="1" stopColor="#d9e6fa" />
          </linearGradient>
        </defs>
      </>,
    ),
  calculator: (s) =>
    svg(
      s,
      <>
        <rect x="8" y="4" width="32" height="40" rx="4" fill="#3b3f4a" />
        <rect x="12" y="8" width="24" height="9" rx="2" fill="#a8d1ff" />
        {[0, 1, 2].map((r) =>
          [0, 1, 2, 3].map((c) => (
            <rect
              key={`${r}${c}`}
              x={12 + c * 6.3}
              y={21 + r * 7.3}
              width="4.8"
              height="5.5"
              rx="1"
              fill={c === 3 ? '#4aa3ff' : '#6c7280'}
            />
          )),
        )}
      </>,
    ),
  paint: (s) =>
    svg(
      s,
      <>
        <path d="M24 5C12.4 5 4 13 4 23c0 9 7 14 13 14 3 0 4-2 4-4s-2-3-2-5 2-4 5-4h9c6 0 11-4 11-10C44 10 35 5 24 5z" fill="#f7f1e6" stroke="#d8c9ad" />
        <circle cx="13" cy="20" r="3.4" fill="#e74856" />
        <circle cx="20" cy="12" r="3.4" fill="#ffb900" />
        <circle cx="30" cy="11" r="3.4" fill="#16c60c" />
        <circle cx="37" cy="17" r="3.4" fill="#0078d4" />
        <path d="M44 30 30 44l-4-1 1-4 14-14z" fill="#8e562e" />
        <path d="m26 43 1-4 3 3z" fill="#333" />
      </>,
    ),
  terminal: (s) =>
    svg(
      s,
      <>
        <rect x="4" y="7" width="40" height="34" rx="4" fill="#2b2b2b" />
        <rect x="4" y="7" width="40" height="7" rx="4" fill="#3c3c3c" />
        <rect x="4" y="11" width="40" height="3" fill="#3c3c3c" />
        <path d="m11 21 7 5-7 5" stroke="#4cc2ff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M21 33h12" stroke="#e6e6e6" strokeWidth="2.6" strokeLinecap="round" />
      </>,
    ),
  settings: (s) =>
    svg(
      s,
      <>
        <defs>
          <linearGradient id="stg" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8a95a6" />
            <stop offset="1" stopColor="#4d5665" />
          </linearGradient>
        </defs>
        <path
          d="M21 4h6l1 5.2 3.5 1.5 4.4-3 4.2 4.2-3 4.4 1.5 3.5L44 21v6l-5.2 1-1.5 3.5 3 4.4-4.2 4.2-4.4-3-3.5 1.5L27 44h-6l-1-5.2-3.5-1.5-4.4 3-4.2-4.2 3-4.4L9.4 28 4 27v-6l5.2-1 1.5-3.5-3-4.4 4.2-4.2 4.4 3L20 9.2z"
          fill="url(#stg)"
        />
        <circle cx="24" cy="24" r="7" fill="#e9edf2" />
      </>,
    ),
  photos: (s) =>
    svg(
      s,
      <>
        <defs>
          <linearGradient id="pho" x1="4" y1="6" x2="44" y2="42" gradientUnits="userSpaceOnUse">
            <stop stopColor="#5fc6ff" />
            <stop offset="1" stopColor="#1062c9" />
          </linearGradient>
        </defs>
        <rect x="4" y="7" width="40" height="34" rx="5" fill="url(#pho)" />
        <path d="m4 34 12-12 9 9 6-5 13 11v.5c0 2.2-1.8 3.5-4 3.5H8c-2.2 0-4-1.3-4-3.5z" fill="#fff" opacity=".92" />
        <circle cx="33" cy="16" r="4" fill="#fff3b0" />
      </>,
    ),
  taskmgr: (s) =>
    svg(
      s,
      <>
        <rect x="5" y="6" width="38" height="36" rx="4" fill="#1e2a3a" />
        <path d="M9 31h6l4-12 5 18 5-13 3 7h7" stroke="#47d16c" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>,
    ),
  recycle: (s) =>
    svg(
      s,
      <>
        <defs>
          <linearGradient id="rb" x1="10" y1="10" x2="38" y2="44" gradientUnits="userSpaceOnUse">
            <stop stopColor="#e9f1fb" stopOpacity=".95" />
            <stop offset="1" stopColor="#a5bad3" stopOpacity=".95" />
          </linearGradient>
        </defs>
        <path d="M10 13h28l-3 28c-.2 1.7-1.6 3-3.3 3H16.3c-1.7 0-3.1-1.3-3.3-3z" fill="url(#rb)" stroke="#7d93ae" />
        <rect x="8" y="9" width="32" height="5" rx="2" fill="#dbe6f3" stroke="#7d93ae" />
        <path d="M18 19v19M24 19v19M30 19v19" stroke="#8ea4bf" strokeWidth="1.6" />
      </>,
    ),
  recycleFull: (s) =>
    svg(
      s,
      <>
        <path d="M10 13h28l-3 28c-.2 1.7-1.6 3-3.3 3H16.3c-1.7 0-3.1-1.3-3.3-3z" fill="#cfdceb" stroke="#7d93ae" />
        <path d="M14 13c1-6 6-9 10-6 3-4 9-2 10 6z" fill="#fff" stroke="#9aaabe" />
        <path d="M17 7l4 6M28 5l-2 8" stroke="#e6b450" strokeWidth="2" />
        <rect x="8" y="12" width="32" height="5" rx="2" fill="#dbe6f3" stroke="#7d93ae" />
        <path d="M18 21v17M24 21v17M30 21v17" stroke="#8ea4bf" strokeWidth="1.6" />
      </>,
    ),
  thispc: (s) =>
    svg(
      s,
      <>
        <rect x="4" y="8" width="40" height="27" rx="3" fill="#36404f" />
        <rect x="6.5" y="10.5" width="35" height="22" rx="1.5" fill="#3aa0f2" />
        <rect x="18" y="35" width="12" height="5" fill="#9aa7b8" />
        <rect x="13" y="39" width="22" height="3" rx="1.5" fill="#c3ccd8" />
      </>,
    ),
  drive: (s) =>
    svg(
      s,
      <>
        <rect x="4" y="16" width="40" height="18" rx="3" fill="#d5dbe4" stroke="#8d99a8" />
        <rect x="8" y="26" width="16" height="3" rx="1.5" fill="#3ccf5c" />
        <StartLogoMini />
      </>,
    ),
  user: (s) =>
    svg(
      s,
      <>
        <circle cx="24" cy="24" r="22" fill="#cdd6e3" />
        <circle cx="24" cy="19" r="8" fill="#7b8797" />
        <path d="M9 38c3-7 8.5-10 15-10s12 3 15 10a20 20 0 0 1-30 0z" fill="#7b8797" />
      </>,
    ),
  edge: (s) =>
    svg(
      s,
      <>
        <defs>
          <linearGradient id="br" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop stopColor="#35c1f1" />
            <stop offset="1" stopColor="#1171c9" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="20" fill="url(#br)" />
        <path d="M4 24h40M24 4c6 6 6 34 0 40M24 4c-6 6-6 34 0 40" stroke="#fff" strokeWidth="2" fill="none" opacity=".85" />
      </>,
    ),
};

function StartLogoMini() {
  return (
    <g transform="translate(31 20) scale(.22)">
      <rect x="4" y="4" width="19" height="19" fill="#0a68d8" />
      <rect x="25" y="4" width="19" height="19" fill="#0a68d8" />
      <rect x="4" y="25" width="19" height="19" fill="#0a68d8" />
      <rect x="25" y="25" width="19" height="19" fill="#0a68d8" />
    </g>
  );
}

const CODE_EXT = ['js', 'ts', 'json', 'css', 'html', 'xml', 'py', 'java', 'c', 'cpp', 'cs', 'sh', 'ps1', 'bat', 'ini', 'yml', 'yaml'];
const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'];
const TEXT_EXT = ['txt', 'md', 'log', 'csv', 'rtf'];

export const isImageName = (name: string) => IMAGE_EXT.includes(name.split('.').pop()?.toLowerCase() ?? '');

export function fileIconFor(name: string, size: number): ReactNode {
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  if (IMAGE_EXT.includes(ext)) return FileImageIcon(size);
  if (CODE_EXT.includes(ext)) return FileCodeIcon(size);
  if (TEXT_EXT.includes(ext)) return FileTextIcon(size);
  return FileGenericIcon(size);
}
