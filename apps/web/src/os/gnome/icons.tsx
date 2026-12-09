/**
 * Original icon set for the GNOME/Yaru-style shell. No upstream artwork is used:
 * symbolic icons are drawn on a 16px grid, app icons are simple original shapes.
 */
import type { CSSProperties, ReactNode } from 'react';
import type { FsNode } from '../../kernel/types';
import { extOf } from '../../kernel/vfs';

// ---------------------------------------------------------------- symbolic icons
const S: Record<string, ReactNode> = {
  back: <path d="M10 3 5 8l5 5" />,
  forward: <path d="m6 3 5 5-5 5" />,
  up: <path d="m3 10 5-5 5 5" />,
  down: <path d="m3 6 5 5 5-5" />,
  'chev-right': <path d="m6 3.5 4.5 4.5L6 12.5" />,
  'chev-down': <path d="m3.5 6 4.5 4.5L12.5 6" />,
  'chev-left': <path d="M10 3.5 5.5 8l4.5 4.5" />,
  search: (
    <>
      <circle cx="7" cy="7" r="4.25" />
      <path d="m10.2 10.2 3.3 3.3" />
    </>
  ),
  menu: <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />,
  more: (
    <>
      <circle cx="8" cy="3.5" r=".6" fill="currentColor" />
      <circle cx="8" cy="8" r=".6" fill="currentColor" />
      <circle cx="8" cy="12.5" r=".6" fill="currentColor" />
    </>
  ),
  grid: (
    <>
      <rect x="2.5" y="2.5" width="4.25" height="4.25" rx="1" />
      <rect x="9.25" y="2.5" width="4.25" height="4.25" rx="1" />
      <rect x="2.5" y="9.25" width="4.25" height="4.25" rx="1" />
      <rect x="9.25" y="9.25" width="4.25" height="4.25" rx="1" />
    </>
  ),
  list: <path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.5M2.5 8h.5M2.5 12h.5" />,
  close: <path d="m4 4 8 8M12 4l-8 8" />,
  min: <path d="M4.5 11.5h7" />,
  max: <rect x="4" y="4" width="8" height="8" rx="1.2" />,
  restore: (
    <>
      <rect x="3.5" y="5.5" width="7" height="7" rx="1.2" />
      <path d="M6 3.5h5.3a1.2 1.2 0 0 1 1.2 1.2V10" />
    </>
  ),
  home: <path d="M2.5 7.5 8 3l5.5 4.5M4 6.5V13h3V9.5h2V13h3V6.5" />,
  desktop: (
    <>
      <rect x="2" y="3" width="12" height="8" rx="1.2" />
      <path d="M6 14h4M8 11v3" />
    </>
  ),
  documents: (
    <>
      <path d="M4 2.5h5l3 3v8H4z" />
      <path d="M9 2.5v3h3M6 8.5h4M6 11h4" />
    </>
  ),
  downloads: <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" />,
  music: (
    <>
      <path d="M6 12V4l7-1.5v8" />
      <circle cx="4.5" cy="12" r="1.5" />
      <circle cx="11.5" cy="10.5" r="1.5" />
    </>
  ),
  pictures: (
    <>
      <rect x="2" y="3" width="12" height="10" rx="1.5" />
      <path d="m2.5 11 3.5-3.5 3 3 2-2 2.5 2.5" />
      <circle cx="10.5" cy="6" r="1" />
    </>
  ),
  videos: (
    <>
      <rect x="2" y="4" width="9" height="8" rx="1.5" />
      <path d="m11 7 3-2v6l-3-2" />
    </>
  ),
  trash: <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 9h5.6l.7-9M7 7v4M9 7v4" />,
  star: <path d="m8 2.3 1.7 3.6 3.9.5-2.9 2.7.8 3.9L8 11.1 4.5 13l.8-3.9-2.9-2.7 3.9-.5z" />,
  starred: <path d="m8 2.3 1.7 3.6 3.9.5-2.9 2.7.8 3.9L8 11.1 4.5 13l.8-3.9-2.9-2.7 3.9-.5z" fill="currentColor" />,
  recent: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 5v3.2l2.2 1.3" />
    </>
  ),
  plus: <path d="M8 3v10M3 8h10" />,
  'folder-new': (
    <>
      <path d="M2 4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
      <path d="M8 7.3v3.4M6.3 9h3.4" />
    </>
  ),
  'doc-new': (
    <>
      <path d="M4 2.5h5l3 3v8H4z" />
      <path d="M8 7.5v4M6 9.5h4" />
    </>
  ),
  copy: (
    <>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.3" />
      <path d="M10.5 3.5v-.3a.8.8 0 0 0-.8-.7H3.3a.8.8 0 0 0-.8.8v6.4a.8.8 0 0 0 .8.8h.2" />
    </>
  ),
  cut: (
    <>
      <circle cx="4.5" cy="11.5" r="2" />
      <circle cx="11.5" cy="11.5" r="2" />
      <path d="M6 10 12 2.5M10 10 4 2.5" />
    </>
  ),
  paste: (
    <>
      <path d="M5.5 3H4a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1h-1.5" />
      <rect x="5.5" y="2" width="5" height="2.3" rx=".8" />
    </>
  ),
  edit: <path d="M10.5 3 13 5.5 6 12.5H3.5V10zM9 4.5 11.5 7" />,
  info: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 7.3V11M8 5v.2" />
    </>
  ),
  warning: (
    <>
      <path d="M8 2.5 14 13H2z" />
      <path d="M8 6.5v3M8 11.2v.2" />
    </>
  ),
  error: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="m5.8 5.8 4.4 4.4M10.2 5.8l-4.4 4.4" />
    </>
  ),
  question: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M6.3 6.3A1.8 1.8 0 1 1 8 8.5v1M8 11.3v.2" />
    </>
  ),
  wifi: (
    <>
      <path d="M1.8 6a9 9 0 0 1 12.4 0M4 8.4a6 6 0 0 1 8 0M6.2 10.7a3 3 0 0 1 3.6 0" />
      <circle cx="8" cy="12.7" r=".7" fill="currentColor" />
    </>
  ),
  'wifi-off': (
    <>
      <path d="M1.8 6a9 9 0 0 1 12.4 0M4 8.4a6 6 0 0 1 8 0" opacity=".35" />
      <path d="m2.5 2.5 11 11" />
    </>
  ),
  wired: (
    <>
      <rect x="5" y="2.5" width="6" height="4" rx=".8" />
      <path d="M8 6.5v3M3 13.5v-2a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2" />
    </>
  ),
  bluetooth: <path d="m4.5 5 7 6L8 14V2l3.5 3-7 6" />,
  volume: (
    <>
      <path d="M2.5 6h2.5l3.5-3v10L5 10H2.5z" />
      <path d="M10.8 5.5a3.5 3.5 0 0 1 0 5M12.6 3.7a6 6 0 0 1 0 8.6" />
    </>
  ),
  'volume-low': (
    <>
      <path d="M2.5 6h2.5l3.5-3v10L5 10H2.5z" />
      <path d="M10.8 5.5a3.5 3.5 0 0 1 0 5" />
    </>
  ),
  'volume-mute': (
    <>
      <path d="M2.5 6h2.5l3.5-3v10L5 10H2.5z" />
      <path d="m10.5 6 3.5 4M14 6l-3.5 4" />
    </>
  ),
  battery: (
    <>
      <rect x="2" y="5" width="11" height="6.5" rx="1.3" />
      <path d="M14.5 7.2v2.1" />
      <rect x="3.5" y="6.5" width="6.5" height="3.5" rx=".4" fill="currentColor" stroke="none" />
    </>
  ),
  power: <path d="M8 2.5v5M5 4.3a5 5 0 1 0 6 0" />,
  lock: (
    <>
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.3" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </>
  ),
  settings: (
    <>
      <circle cx="8" cy="8" r="2" />
      <path d="M8 1.8v1.7M8 12.5v1.7M14.2 8h-1.7M3.5 8H1.8M12.4 3.6l-1.2 1.2M4.8 11.2l-1.2 1.2M12.4 12.4l-1.2-1.2M4.8 4.8 3.6 3.6" />
      <circle cx="8" cy="8" r="4.3" />
    </>
  ),
  night: <path d="M12.5 10A5.5 5.5 0 0 1 6 3.5a5.5 5.5 0 1 0 6.5 6.5z" />,
  dark: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" />
    </>
  ),
  plane: <path d="M7 2.5c0-.6.4-1 1-1s1 .4 1 1V6l5 3v1.5L9 9v3l1.5 1.2V14.5L8 13.8l-2.5.7v-1.3L7 12V9l-5 1.5V9l5-3z" />,
  sun: (
    <>
      <circle cx="8" cy="8" r="2.8" />
      <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
    </>
  ),
  camera: (
    <>
      <path d="M2 5.5a1 1 0 0 1 1-1h2l1-1.5h4l1 1.5h2a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
      <circle cx="8" cy="8.5" r="2.3" />
    </>
  ),
  check: <path d="m3 8.5 3.2 3L13 4.5" />,
  external: <path d="M9 2.5h4.5V7M13.5 2.5 7.5 8.5M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3" />,
  terminal: (
    <>
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
      <path d="m4 6 2.3 2L4 10M8 10.5h4" />
    </>
  ),
  refresh: <path d="M13 3.5V7H9.5M12.7 7A5 5 0 1 0 12 11" />,
  eye: (
    <>
      <path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" />
      <circle cx="8" cy="8" r="2" />
    </>
  ),
  'zoom-in': (
    <>
      <circle cx="7" cy="7" r="4.25" />
      <path d="m10.2 10.2 3.3 3.3M5 7h4M7 5v4" />
    </>
  ),
  'zoom-out': (
    <>
      <circle cx="7" cy="7" r="4.25" />
      <path d="m10.2 10.2 3.3 3.3M5 7h4" />
    </>
  ),
  rotate: <path d="M3 3.5V7h3.5M3.3 7A5 5 0 1 1 4 11" />,
  display: (
    <>
      <rect x="1.5" y="2.5" width="13" height="8.5" rx="1.2" />
      <path d="M5.5 14h5M8 11v3" />
    </>
  ),
  keyboard: (
    <>
      <rect x="1.5" y="4" width="13" height="8" rx="1.3" />
      <path d="M4 6.5h.5M6.5 6.5H7M9 6.5h.5M11.5 6.5h.5M4.5 9.5h7" />
    </>
  ),
  mouse: (
    <>
      <rect x="4" y="1.8" width="8" height="12.4" rx="4" />
      <path d="M8 4v2.5" />
    </>
  ),
  bell: <path d="M4 11.5V7.2a4 4 0 0 1 8 0v4.3l1.2 1H2.8zM6.5 13.5a1.5 1.5 0 0 0 3 0" />,
  'bell-off': (
    <>
      <path d="M4 11.5V7.2a4 4 0 0 1 8 0v4.3l1.2 1H2.8zM6.5 13.5a1.5 1.5 0 0 0 3 0" opacity=".4" />
      <path d="m2.5 2.5 11 11" />
    </>
  ),
  user: (
    <>
      <circle cx="8" cy="5.5" r="2.8" />
      <path d="M2.8 14a5.2 5.2 0 0 1 10.4 0" />
    </>
  ),
  apps: (
    <>
      {[3, 8, 13].flatMap((x) => [3, 8, 13].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.1" fill="currentColor" stroke="none" />))}
    </>
  ),
  speaker: (
    <>
      <rect x="4" y="1.8" width="8" height="12.4" rx="1.5" />
      <circle cx="8" cy="9.5" r="2.3" />
      <path d="M8 4.5v.2" />
    </>
  ),
  'power-mode': <path d="M9 1.5 3.5 9H8l-1 5.5L12.5 7H8z" />,
  shield: <path d="M8 1.8 13 3.8v4c0 3-2.2 5.3-5 6.4-2.8-1.1-5-3.4-5-6.4v-4z" />,
  dock: (
    <>
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
      <path d="M5 2.5v11" />
    </>
  ),
  palette: (
    <>
      <path d="M8 1.8a6.2 6.2 0 0 0 0 12.4c1 0 1.4-.7 1.1-1.5-.4-1 .2-1.9 1.3-1.9h1.4a2.4 2.4 0 0 0 2.4-2.4A6.4 6.4 0 0 0 8 1.8z" />
      <circle cx="5" cy="7" r=".7" fill="currentColor" />
      <circle cx="7.5" cy="4.6" r=".7" fill="currentColor" />
      <circle cx="10.7" cy="5.6" r=".7" fill="currentColor" />
    </>
  ),
  computer: (
    <>
      <rect x="2" y="2.5" width="12" height="8.5" rx="1.2" />
      <path d="M4.5 13.5h7" />
    </>
  ),
  drive: (
    <>
      <rect x="1.8" y="4.5" width="12.4" height="7" rx="1.5" />
      <path d="M4.3 8h.2M11 8h1" />
    </>
  ),
  globe: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M2 8h12M8 2c-2.2 2.4-2.2 9.6 0 12M8 2c2.2 2.4 2.2 9.6 0 12" />
    </>
  ),
  bookmark: <path d="M4.5 2.5h7v11L8 11l-3.5 2.5z" />,
  calendar: (
    <>
      <rect x="2" y="3.5" width="12" height="10" rx="1.3" />
      <path d="M2 6.8h12M5 2v3M11 2v3" />
    </>
  ),
  clock: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 4.8V8l2.3 1.4" />
    </>
  ),
  apps2: (
    <>
      <rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1.2" />
      <rect x="9" y="2.5" width="4.5" height="4.5" rx="1.2" />
      <rect x="2.5" y="9" width="4.5" height="4.5" rx="1.2" />
      <path d="M11.25 9v4.5M9 11.25h4.5" />
    </>
  ),
  share: (
    <>
      <circle cx="4" cy="8" r="1.7" />
      <circle cx="12" cy="4" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <path d="m5.6 7.2 4.8-2.4M5.6 8.8l4.8 2.4" />
    </>
  ),
  undo: <path d="M5.5 4 2.5 7l3 3M3 7h6.5a4 4 0 0 1 0 8H8" />,
  redo: <path d="m10.5 4 3 3-3 3M13 7H6.5a4 4 0 0 0 0 8H8" />,
  save: (
    <>
      <path d="M3 2.5h8l2.5 2.5v8.5H3z" />
      <path d="M5.5 2.5v3h4.5v-3M5 13.5V9.5h6v4" />
    </>
  ),
  open: <path d="M2 4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />,
  'select-all': (
    <>
      <rect x="2.5" y="2.5" width="11" height="11" rx="1.3" strokeDasharray="2 1.6" />
      <rect x="5.5" y="5.5" width="5" height="5" rx=".6" />
    </>
  ),
  tab: (
    <>
      <rect x="1.5" y="3" width="13" height="10" rx="1.3" />
      <path d="M1.5 6h6V3" />
    </>
  ),
  cpu: (
    <>
      <rect x="4" y="4" width="8" height="8" rx="1" />
      <path d="M6 1.8V4M10 1.8V4M6 12v2.2M10 12v2.2M1.8 6H4M1.8 10H4M12 6h2.2M12 10h2.2" />
    </>
  ),
  memory: (
    <>
      <rect x="1.5" y="4.5" width="13" height="6" rx="1" />
      <path d="M4 10.5v2M7 10.5v2M10 10.5v2M13 10.5v2M4.5 6.5v2M7.5 6.5v2M10.5 6.5v2" />
    </>
  ),
  activity: <path d="M1.5 8.5h3l2-5 3 9 2-4h3" />,
  pin: <path d="M6 2.5h4l-.6 4 2.3 2.2H4.3L6.6 6.5zM8 8.7v5" />,
  unpin: (
    <>
      <path d="M6 2.5h4l-.6 4 2.3 2.2H4.3L6.6 6.5zM8 8.7v5" opacity=".45" />
      <path d="m2.5 2.5 11 11" />
    </>
  ),
  location: (
    <>
      <path d="M8 14s-4.5-4.3-4.5-7.5a4.5 4.5 0 0 1 9 0C12.5 9.7 8 14 8 14z" />
      <circle cx="8" cy="6.5" r="1.5" />
    </>
  ),
  network: (
    <>
      <rect x="6" y="1.8" width="4" height="3.4" rx=".6" />
      <rect x="1.8" y="10.8" width="4" height="3.4" rx=".6" />
      <rect x="10.2" y="10.8" width="4" height="3.4" rx=".6" />
      <path d="M8 5.2V8M3.8 10.8V8h8.4v2.8" />
    </>
  ),
};

export type SymName = keyof typeof S | string;

export function Sym({ name, size = 16, weight = 1.4, style, className }: { name: SymName; size?: number; weight?: number; style?: CSSProperties; className?: string }) {
  return (
    <svg
      className={`sym ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      aria-hidden
    >
      {S[name] ?? S.info}
    </svg>
  );
}

// ---------------------------------------------------------------- distro emblem
/** Original emblem (not a distro trademark): a ring with three orbiting dots. */
export function Emblem({ size = 64, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="18" fill="none" stroke={color} strokeWidth="7" />
      {[0, 120, 240].map((a) => {
        const r = (a * Math.PI) / 180;
        return <circle key={a} cx={32 + Math.cos(r) * 26} cy={32 + Math.sin(r) * 26} r="6" fill={color} />;
      })}
    </svg>
  );
}

// ---------------------------------------------------------------- folders
const FOLDER_GLYPH: Record<string, string> = {
  home: 'home',
  desktop: 'desktop',
  documents: 'documents',
  downloads: 'downloads',
  music: 'music',
  pictures: 'pictures',
  videos: 'videos',
  templates: 'doc-new',
  public: 'share',
};

export function FolderIcon({ size = 64, special }: { size?: number; special?: string }) {
  const g = special ? FOLDER_GLYPH[special] : undefined;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="gn-folder">
      <path d="M6 14a4 4 0 0 1 4-4h14l5 5h25a4 4 0 0 1 4 4v4H6z" style={{ fill: 'var(--folder-back)' }} />
      <path d="M6 20a3 3 0 0 1 3-3h46a3 3 0 0 1 3 3v29a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" style={{ fill: 'var(--folder-front)' }} />
      <path d="M6 20a3 3 0 0 1 3-3h46a3 3 0 0 1 3 3v2H6z" fill="#fff" opacity=".18" />
      {g && (
        <g transform="translate(22 24) scale(1.25)" stroke="var(--folder-glyph)" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          {S[g]}
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- files
const FILE_COLORS: Record<string, string> = {
  txt: '#8b8b8b',
  md: '#5a6dd8',
  log: '#8b8b8b',
  json: '#c0861a',
  js: '#c9a400',
  ts: '#2f74c0',
  html: '#e0612f',
  htm: '#e0612f',
  css: '#3d7fd6',
  py: '#3a72a8',
  sh: '#2e2e2e',
  csv: '#2f9b52',
  pdf: '#d23b2f',
  zip: '#8a5a2b',
  deb: '#a43f8c',
};

export const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp'];
export const isImageName = (name: string) => IMAGE_EXTS.includes(extOf(name));

export function FileIcon({ size = 64, name }: { size?: number; name: string }) {
  const ext = extOf(name);
  const color = FILE_COLORS[ext] ?? '#9a9a9a';
  const isCode = ['js', 'ts', 'html', 'htm', 'css', 'py', 'json', 'sh'].includes(ext);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path d="M14 6h26l12 12v38a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" fill="#fbfbfb" stroke="#00000026" />
      <path d="M40 6v9a3 3 0 0 0 3 3h9" fill="#e4e4e4" stroke="#00000026" />
      {isCode ? (
        <path d="m25 31-6 6 6 6M39 31l6 6-6 6M35 28l-6 18" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <g stroke={color} strokeWidth="2.4" strokeLinecap="round" opacity=".75">
          <path d="M19 28h26M19 34h26M19 40h26M19 46h16" />
        </g>
      )}
      {ext && ext.length <= 4 && !['txt'].includes(ext) && (
        <>
          <rect x="11" y="46" width={Math.max(18, ext.length * 7 + 8)} height="11" rx="2" fill={color} />
          <text x={11 + Math.max(18, ext.length * 7 + 8) / 2} y="54.5" fontSize="8" fontWeight="700" fill="#fff" textAnchor="middle" fontFamily="system-ui">
            {ext.toUpperCase()}
          </text>
        </>
      )}
    </svg>
  );
}

export function NodeIcon({ node, size = 64, thumbs = true }: { node: FsNode; size?: number; thumbs?: boolean }) {
  if (node.kind === 'dir') return <FolderIcon size={size} special={node.meta.special as string | undefined} />;
  if (thumbs && isImageName(node.name) && node.content?.startsWith('data:')) {
    return (
      <span className="gn-thumb" style={{ width: size, height: size }}>
        <img src={node.content} alt="" draggable={false} />
      </span>
    );
  }
  if (node.meta.shortcut) {
    return <span style={{ display: 'inline-flex' }}>{AppIcons[node.meta.shortcut as string]?.(size) ?? <FileIcon size={size} name={node.name} />}</span>;
  }
  return <FileIcon size={size} name={node.name} />;
}

// ---------------------------------------------------------------- app icons
const tile = (size: number, body: ReactNode, id: string, from: string, to: string, round = 14) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
    <defs>
      <linearGradient id={`g-${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={from} />
        <stop offset="1" stopColor={to} />
      </linearGradient>
    </defs>
    <rect x="5" y="6" width="54" height="54" rx={round} fill="#0000002a" />
    <rect x="5" y="4" width="54" height="54" rx={round} fill={`url(#g-${id})`} />
    <rect x="5.5" y="4.5" width="53" height="53" rx={round - 0.5} fill="none" stroke="#ffffff30" />
    {body}
  </svg>
);

export const AppIcons: Record<string, (size: number) => ReactNode> = {
  files: (s) =>
    tile(
      s,
      <>
        <path d="M15 22a3 3 0 0 1 3-3h9l4 4h15a3 3 0 0 1 3 3v3H15z" fill="#c75a20" />
        <path d="M15 27a2 2 0 0 1 2-2h30a2 2 0 0 1 2 2v17a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3z" fill="#f2824a" />
        <path d="M27 34h10" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".9" />
      </>,
      'files',
      '#f3f3f3',
      '#d8d8d8',
    ),
  terminal: (s) =>
    tile(
      s,
      <>
        <rect x="11" y="10" width="42" height="6" rx="2" fill="#ffffff22" />
        <path d="m18 26 9 7-9 7" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M31 42h14" stroke="#e9e9e9" strokeWidth="3.4" strokeLinecap="round" />
      </>,
      'terminal',
      '#4a4a4f',
      '#232326',
    ),
  texteditor: (s) =>
    tile(
      s,
      <>
        <rect x="16" y="12" width="32" height="38" rx="3" fill="#fff" />
        <path d="M21 21h22M21 27h22M21 33h22M21 39h14" stroke="#9aa5b8" strokeWidth="2.3" strokeLinecap="round" />
        <path d="m44 30 6 6-12 12h-6v-6z" fill="#f6b73c" stroke="#b37a10" strokeWidth="1.2" strokeLinejoin="round" />
      </>,
      'texteditor',
      '#5aa0f2',
      '#2d6fd1',
    ),
  settings: (s) =>
    tile(
      s,
      <g transform="translate(32 31)">
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x="-4" y="-19" width="8" height="10" rx="2" fill="#f4f4f4" transform={`rotate(${i * 45})`} />
        ))}
        <circle r="13" fill="#f4f4f4" />
        <circle r="6" fill="#6f6f74" />
      </g>,
      'settings',
      '#8a8a90',
      '#5b5b60',
    ),
  calculator: (s) =>
    tile(
      s,
      <>
        <rect x="15" y="11" width="34" height="11" rx="2.5" fill="#d9f1e3" />
        {[0, 1, 2].flatMap((r) =>
          [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={15 + c * 12} y={26 + r * 9.5} width="9.5" height="7" rx="2" fill={c === 2 ? '#f08a3c' : '#f1f1f1'} />),
        )}
      </>,
      'calc',
      '#52525a',
      '#2e2e33',
    ),
  imageviewer: (s) =>
    tile(
      s,
      <>
        <rect x="12" y="14" width="40" height="30" rx="4" fill="#fff" />
        <path d="m14 41 11-12 8 8 5-5 12 9v1H14z" fill="#3aa36a" />
        <circle cx="42" cy="22" r="4" fill="#f5c542" />
      </>,
      'img',
      '#6cc2f0',
      '#2f86c9',
    ),
  firefox: (s) => (
    <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <radialGradient id="g-ff" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#ffd75e" />
          <stop offset=".45" stopColor="#ff7a2f" />
          <stop offset="1" stopColor="#b3205e" />
        </radialGradient>
        <linearGradient id="g-ff2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6a4bd8" />
          <stop offset="1" stopColor="#2b1b7a" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="34" r="26" fill="#0000002a" />
      <circle cx="32" cy="32" r="26" fill="url(#g-ff)" />
      <circle cx="35" cy="30" r="15" fill="url(#g-ff2)" />
      <path d="M20 31c0-8 7-14 15-14 6 0 10 3 12 7-3-2-7-3-10-2 5 2 7 7 6 12-3-5-9-6-13-3s-4 9 1 12c-6 1-11-4-11-12z" fill="#ffb43a" opacity=".95" />
    </svg>
  ),
  sysmonitor: (s) =>
    tile(
      s,
      <>
        <rect x="11" y="13" width="42" height="32" rx="3" fill="#1d2b22" />
        <path d="M14 36h7l4-11 6 16 5-10 3 5h10" fill="none" stroke="#5be08c" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </>,
      'sysmon',
      '#5f6b63',
      '#36403a',
    ),
  trash: (s) => (
    <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden>
      <path d="M17 17h30l-3 39a3 3 0 0 1-3 3H23a3 3 0 0 1-3-3z" fill="#d9d9d9" stroke="#0000002e" />
      <rect x="13" y="11" width="38" height="7" rx="2.5" fill="#bdbdbd" stroke="#0000002e" />
      <path d="M26 25v26M32 25v26M38 25v26" stroke="#9c9c9c" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  ),
  'trash-full': (s) => (
    <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden>
      <path d="M22 12h20l-2 8H24z" fill="#f5f0d8" stroke="#0000002e" />
      <path d="M30 8h14l-3 10H28z" fill="#cfe6ff" stroke="#0000002e" />
      <path d="M17 17h30l-3 39a3 3 0 0 1-3 3H23a3 3 0 0 1-3-3z" fill="#d9d9d9" stroke="#0000002e" />
      <rect x="13" y="15" width="38" height="7" rx="2.5" fill="#bdbdbd" stroke="#0000002e" />
      <path d="M26 28v23M32 28v23M38 28v23" stroke="#9c9c9c" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  ),
  appcenter: (s) =>
    tile(
      s,
      <>
        <path d="M20 22h24l-2 24H22z" fill="#fff" />
        <path d="M26 22a6 6 0 0 1 12 0" fill="none" stroke="#fff" strokeWidth="3" />
        <path d="m29 30 3 3 5-6" fill="none" stroke="#e95420" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </>,
      'appc',
      '#f07a43',
      '#c9431b',
    ),
};

/** Wraps a raw SVG icon so it can be shown inside the dock / grid at any size. */
export function AppIcon({ id, size }: { id: string; size: number }) {
  const f = AppIcons[id];
  return <>{f ? f(size) : <Sym name="apps" size={size} />}</>;
}
