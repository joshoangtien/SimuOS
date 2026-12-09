/* Windows 11 icons: Fluent UI System Icons for glyphs, original colour artwork for apps/files. */
import type { ReactNode, SVGProps } from 'react';
import { FLUENT_GLYPHS } from './fluentGlyphs';

// ---------------- monochrome UI glyphs ----------------
// Most glyphs come from Fluent UI System Icons (see fluentGlyphs.ts, regenerate with `pnpm gen:glyphs`).
// These few are drawn here as 16x16 strokes in currentColor.
const GLYPHS: Record<string, ReactNode> = {
  min: <path d="M3 8h10" />,
  max: <rect x="3.5" y="3.5" width="9" height="9" rx="1.2" />,
  restore: (
    <>
      <rect x="3" y="5" width="8" height="8" rx="1.2" />
      <path d="M5.5 3h6.3A1.2 1.2 0 0 1 13 4.2v6.3" />
    </>
  ),
  // Window caption buttons stay hairline like Windows 11's title bar.
  chromeClose: <path d="m3 3 10 10M13 3 3 13" />,
  dot: <circle cx="8" cy="8" r="2.5" fill="currentColor" stroke="none" />,
};

/** Glyphs drawn locally (hairline caption buttons, radio dot); everything else comes from Fluent. */
const LOCAL_ONLY = new Set(['min', 'max', 'restore', 'chromeClose', 'dot']);

export function Glyph({
  name,
  size = 16,
  weight = 1.15,
  ...rest
}: { name: string; size?: number; weight?: number } & SVGProps<SVGSVGElement>) {
  const fluent = LOCAL_ONLY.has(name) ? undefined : (FLUENT_GLYPHS[name] ?? FLUENT_GLYPHS.info);
  if (fluent)
    return (
      <svg width={size} height={size} viewBox={`0 0 ${fluent[0]} ${fluent[0]}`} fill="currentColor" aria-hidden {...rest}>
        <path d={fluent[1]} />
      </svg>
    );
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
      {GLYPHS[name]}
    </svg>
  );
}

// ---------------- colorful app / file icons (48x48 viewBox) ----------------
// Original artwork following Windows 11 icon construction: shapes fill the 48px canvas
// (about 3px margin), light from the top-left, soft gradients and a slightly darker base.
type IconFn = (size: number) => ReactNode;

// Gradient ids must be unique per rendered icon: identical ids across icons break when one copy is hidden.
let gidSeq = 0;
const gid = (p: string) => `${p}${(gidSeq = (gidSeq + 1) % 1e9)}`;

const svg = (size: number, body: ReactNode, vb = 48) => (
  <svg width={size} height={size} viewBox={`0 0 ${vb} ${vb}`} aria-hidden>
    {body}
  </svg>
);

const lin = (id: string, stops: [string, string], x1 = 0, y1 = 0, x2 = 0, y2 = 48) => (
  <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2} gradientUnits="userSpaceOnUse">
    <stop stopColor={stops[0]} />
    <stop offset="1" stopColor={stops[1]} />
  </linearGradient>
);

export const StartLogo = ({ size = 24 }: { size?: number }) => {
  const g = gid('st');
  return svg(
    size,
    <>
      <defs>{lin(g, ['#3ccbf4', '#0f6cbd'], 4, 4, 44, 44)}</defs>
      <rect x="4" y="4" width="19.4" height="19.4" rx="1.6" fill={`url(#${g})`} />
      <rect x="24.6" y="4" width="19.4" height="19.4" rx="1.6" fill={`url(#${g})`} />
      <rect x="4" y="24.6" width="19.4" height="19.4" rx="1.6" fill={`url(#${g})`} />
      <rect x="24.6" y="24.6" width="19.4" height="19.4" rx="1.6" fill={`url(#${g})`} />
    </>,
  );
};

// ---- folders ----
const FOLDER_BACK = 'M3 10.5A3.5 3.5 0 0 1 6.5 7h10.6c.9 0 1.8.4 2.5 1l3 2.8h19A3.5 3.5 0 0 1 45 14.3V37.5a3.5 3.5 0 0 1-3.5 3.5h-35A3.5 3.5 0 0 1 3 37.5z';
const FOLDER_FRONT = 'M3 18.5A3.5 3.5 0 0 1 6.5 15h12.3c.9 0 1.7-.3 2.4-.9l2.2-1.8c.6-.5 1.4-.8 2.2-.8h15.9a3.5 3.5 0 0 1 3.5 3.5v22a3.5 3.5 0 0 1-3.5 3.5h-35A3.5 3.5 0 0 1 3 37.5z';

const folderBase = (badge?: ReactNode) => {
  const back = gid('fb');
  const front = gid('ff');
  return (
    <>
      <defs>
        {lin(back, ['#e6a40c', '#c78600'], 0, 7, 0, 41)}
        {lin(front, ['#ffdc74', '#f5b30c'], 3, 12, 45, 41)}
      </defs>
      <path d={FOLDER_BACK} fill={`url(#${back})`} />
      <path d={FOLDER_FRONT} fill={`url(#${front})`} />
      <path d="M3 18.5A3.5 3.5 0 0 1 6.5 15h12.3c.9 0 1.7-.3 2.4-.9l2.2-1.8c.6-.5 1.4-.8 2.2-.8h15.9a3.5 3.5 0 0 1 3.5 3.5v.8a3.5 3.5 0 0 0-3.5-3.5H25.1c-.8 0-1.6.3-2.2.8l-2.2 1.8c-.7.6-1.5.9-2.4.9H6.5A3.5 3.5 0 0 0 3 19.3z" fill="#ffeeb3" />
      <path d="M3 37.5V37a3.5 3.5 0 0 0 3.5 3.5h35A3.5 3.5 0 0 0 45 37v.5a3.5 3.5 0 0 1-3.5 3.5h-35A3.5 3.5 0 0 1 3 37.5z" fill="#e6a520" opacity=".6" />
      {badge && <g transform="translate(15 17)">{badge}</g>}
    </>
  );
};

export const FolderIcon: IconFn = (s) => svg(s, folderBase());

/** Badges are drawn on an 18x18 area in the middle of the folder front. */
const folderWith = (badge: () => ReactNode): IconFn => (s) => svg(s, folderBase(badge()));

const monitor = (screen: [string, string]) => {
  const g = gid('mn');
  return (
    <>
      <defs>{lin(g, screen, 4, 6, 44, 34)}</defs>
      <rect x="3" y="6" width="42" height="29" rx="3" fill="#3b4453" />
      <rect x="5" y="8" width="38" height="25" rx="1.6" fill={`url(#${g})`} />
      <path d="M19 35h10l1.2 5h-12.4z" fill="#8e9aab" />
      <rect x="13" y="39.5" width="22" height="3.5" rx="1.75" fill="#b9c3d1" />
    </>
  );
};

export const SpecialFolderIcons: Record<string, IconFn> = {
  desktop: (s) => svg(s, monitor(['#79c8ff', '#1a6fd6'])),
  documents: folderWith(() => (
    <>
      <path d="M3.5 0h8.2L16 4.3V17a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V1a1 1 0 0 1 1-1z" fill="#fff" />
      <path d="M11.5 0v3.3a1 1 0 0 0 1 1H16" fill="#d6e4f5" />
      <path d="M5.5 8h7.5M5.5 11h7.5M5.5 14h5" stroke="#3b82d6" strokeWidth="1.3" strokeLinecap="round" />
    </>
  )),
  downloads: folderWith(() => (
    <path d="M9 1v11m0 0L4.5 7.5M9 12l4.5-4.5M3 16.5h12" stroke="#1565c8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  )),
  pictures: folderWith(() => (
    <>
      <rect x="0" y="1" width="18" height="15" rx="2" fill="#2f9cf0" />
      <path d="M0 13l5.5-5.5 4.5 4.5 2.5-2 5.5 4.5v.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2z" fill="#1f7a3b" />
      <circle cx="13" cy="5.5" r="2" fill="#ffe680" />
    </>
  )),
  music: folderWith(() => (
    <path d="M7 14.2V3.4L16 1v10.8M7 14.2a2.7 2.7 0 1 1-2.7-2.7H7zm9-2.4a2.7 2.7 0 1 1-2.7-2.7H16z" fill="#e0457b" />
  )),
  videos: folderWith(() => (
    <>
      <rect x="0" y="2" width="18" height="14" rx="2.2" fill="#7c4dde" />
      <path d="m7 5.8 5.5 3.2L7 12.2z" fill="#fff" />
    </>
  )),
};

// ---- files ----
const page = (body?: ReactNode) => {
  const g = gid('pg');
  return (
    <>
      <defs>{lin(g, ['#ffffff', '#f1f4f8'], 0, 3, 0, 45)}</defs>
      <path d="M10.5 3h17.3c.8 0 1.6.3 2.1.9L39.1 13c.6.6.9 1.4.9 2.1V42a3 3 0 0 1-3 3H10.5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" fill={`url(#${g})`} stroke="#c3ccd8" />
      <path d="M28 3.3V11a3 3 0 0 0 3 3h8.7" fill="#e3e9f1" stroke="#c3ccd8" strokeLinejoin="round" />
      {body}
    </>
  );
};

export const FileGenericIcon: IconFn = (s) => svg(s, page());

export const FileTextIcon: IconFn = (s) =>
  svg(s, page(<path d="M14 21h20M14 26.5h20M14 32h20M14 37.5h13" stroke="#8a97aa" strokeWidth="1.8" strokeLinecap="round" />));

export const FileCodeIcon: IconFn = (s) =>
  svg(
    s,
    page(<path d="m19.5 23.5-5.5 5.5 5.5 5.5M28.5 23.5l5.5 5.5-5.5 5.5" stroke="#6b54d6" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />),
  );

export const FileImageIcon: IconFn = (s) =>
  svg(
    s,
    page(
      <>
        <rect x="12.5" y="19" width="23" height="19" rx="2.2" fill="#2f9cf0" />
        <path d="m12.5 34 6.5-6.5 5.5 5.5 3-2.5 8 6.5v.8a2.2 2.2 0 0 1-2.2 2.2H14.7a2.2 2.2 0 0 1-2.2-2.2z" fill="#1f7a3b" />
        <circle cx="29.5" cy="24" r="2.3" fill="#ffe680" />
      </>,
    ),
  );

export const ThumbIcon = ({ src, size, rotate = 0 }: { src: string; size: number; rotate?: number }) => (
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
        transform: rotate ? `rotate(${rotate}deg)` : undefined,
      }}
    />
  </div>
);

// ---- app icons ----
const gear = (fill: string, hole: string) => (
  <>
    <path
      d="M20.6 3h6.8l1.2 5.6c1.4.5 2.7 1.3 3.9 2.2l5.4-1.8 3.4 5.9-4.3 3.8c.3 1.5.3 3 0 4.6l4.3 3.8-3.4 5.9-5.4-1.8c-1.2.9-2.5 1.7-3.9 2.2L27.4 45h-6.8l-1.2-5.6c-1.4-.5-2.7-1.3-3.9-2.2l-5.4 1.8-3.4-5.9L11 29.3c-.3-1.6-.3-3.1 0-4.6L6.7 20.9l3.4-5.9 5.4 1.8c1.2-.9 2.5-1.7 3.9-2.2z"
      fill={fill}
    />
    <circle cx="24" cy="24" r="7.2" fill={hole} />
  </>
);

export const AppIcons: Record<string, IconFn> = {
  explorer: (s) => {
    const pocket = gid('xb');
    return svg(
      s,
      <>
        {folderBase()}
        <defs>{lin(pocket, ['#2ba3ec', '#0b5cb8'], 10, 29, 38, 41)}</defs>
        <path d="M10 33.5A4.5 4.5 0 0 1 14.5 29h19a4.5 4.5 0 0 1 4.5 4.5V41H10z" fill={`url(#${pocket})`} />
        <path d="M18 33.2h12" stroke="#0a4c9c" strokeWidth="1.3" strokeLinecap="round" />
      </>,
    );
  },
  notepad: (s) => {
    const body = gid('np');
    return svg(
      s,
      <>
        <defs>{lin(body, ['#5bb4ff', '#1f6fd8'], 6, 6, 42, 45)}</defs>
        <rect x="6" y="6" width="36" height="39" rx="4" fill={`url(#${body})`} />
        <rect x="10" y="14" width="28" height="27" rx="2" fill="#f7fbff" />
        <path d="M14.5 21h19M14.5 26.5h19M14.5 32h19M14.5 37h12" stroke="#7aa9e6" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M14 3v8M21.3 3v8M28.6 3v8M36 3v8" stroke="#dbe6f4" strokeWidth="2.6" strokeLinecap="round" />
      </>,
    );
  },
  calculator: (s) => {
    const body = gid('cb');
    return svg(
      s,
      <>
        <defs>{lin(body, ['#4b5160', '#2b2f38'], 0, 3, 0, 45)}</defs>
        <rect x="7" y="3" width="34" height="42" rx="4.5" fill={`url(#${body})`} />
        <rect x="11" y="7" width="26" height="9.5" rx="2" fill="#9fd0ff" />
        {[0, 1, 2].map((r) =>
          [0, 1, 2, 3].map((c) => (
            <rect
              key={`${r}${c}`}
              x={11 + c * 6.75}
              y={20 + r * 7.8}
              width="5.25"
              height="6.2"
              rx="1.3"
              fill={c === 3 ? (r === 2 ? '#2f9cf0' : '#7e8696') : '#636a78'}
            />
          )),
        )}
      </>,
    );
  },
  paint: (s) => {
    const pal = gid('pp');
    return svg(
      s,
      <>
        <defs>{lin(pal, ['#fffaf0', '#efe3cc'], 0, 4, 0, 42)}</defs>
        <path d="M24 4C11.8 4 3 12.4 3 23c0 9.6 7.4 15 13.8 15 3.2 0 4.4-2.1 4.4-4.3 0-2.6-2-3.2-2-5.5 0-2.4 2-4.2 5-4.2h9.6C40.3 24 45 19.8 45 13.6 45 8.8 36 4 24 4z" fill={`url(#${pal})`} stroke="#d6c49f" />
        <circle cx="12.5" cy="20" r="3.6" fill="#e74856" />
        <circle cx="19.5" cy="11.5" r="3.6" fill="#ffb900" />
        <circle cx="30" cy="10" r="3.6" fill="#16c60c" />
        <circle cx="38" cy="15.5" r="3.6" fill="#0f78d4" />
        <path d="M45 28.5 30.6 43a2 2 0 0 1-1 .5l-4 .9.9-4a2 2 0 0 1 .5-1L41.5 25z" fill="#a8683a" />
        <path d="m41.5 25 3.5 3.5 1-1a2.5 2.5 0 0 0-3.5-3.5z" fill="#7d4a26" />
        <path d="m26.5 40.4-.9 4 4-.9z" fill="#2c2c2c" />
      </>,
    );
  },
  terminal: (s) => {
    const body = gid('tb');
    const strip = gid('ts');
    const mark = gid('tc');
    return svg(
      s,
      <>
        <defs>
          {lin(body, ['#4a4a4a', '#2c2c2c'], 3, 7, 45, 41)}
          {lin(strip, ['#c9c9c9', '#707070'], 3, 0, 45, 0)}
          {lin(mark, ['#f2f2f2', '#a9a9a9'], 0, 18, 0, 34)}
        </defs>
        <rect x="3" y="7" width="42" height="35" rx="3.5" fill={`url(#${body})`} />
        <path d="M3 10.5A3.5 3.5 0 0 1 6.5 7h35a3.5 3.5 0 0 1 3.5 3.5V13H3z" fill={`url(#${strip})`} />
        <path d="m10.5 19.5 7 6.5-7 6.5" stroke={`url(#${mark})`} strokeWidth="3.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="22" y="30" width="15" height="4.4" rx="1.2" fill="#e8e8e8" />
      </>,
    );
  },
  settings: (s) => {
    const g = gid('sg');
    return svg(
      s,
      <>
        <defs>{lin(g, ['#9aa6b8', '#525c6c'], 6, 3, 42, 45)}</defs>
        {gear(`url(#${g})`, '#e7ecf2')}
      </>,
    );
  },
  photos: (s) => {
    const g = gid('ph');
    return svg(
      s,
      <>
        <defs>{lin(g, ['#68ccff', '#0f63c9'], 3, 5, 45, 43)}</defs>
        <rect x="3" y="5" width="42" height="38" rx="5" fill={`url(#${g})`} />
        <path d="M3 35.5 16 22.5l9.5 9.5 6-5L45 38.5V38a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z" fill="#fff" opacity=".93" />
        <circle cx="33.5" cy="15" r="4.2" fill="#fff3b0" />
      </>,
    );
  },
  taskmgr: (s) => {
    const g = gid('tm');
    return svg(
      s,
      <>
        <defs>{lin(g, ['#25344a', '#121b28'], 0, 4, 0, 44)}</defs>
        <rect x="3" y="4" width="42" height="40" rx="5" fill={`url(#${g})`} />
        <path d="M8 30h6.5l4.5-13 5.5 19 5-14 3.2 8H40" stroke="#4ade80" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>,
    );
  },
  recycle: (s) => {
    const g = gid('rb');
    return svg(
      s,
      <>
        <defs>{lin(g, ['#eef4fb', '#a8bdd6'], 0, 12, 0, 45)}</defs>
        <path d="M9 13h30l-3.2 29.3a3 3 0 0 1-3 2.7H15.2a3 3 0 0 1-3-2.7z" fill={`url(#${g})`} stroke="#7b91ad" />
        <rect x="6.5" y="8" width="35" height="6" rx="2.2" fill="#dde7f3" stroke="#7b91ad" />
        <path d="M18 19.5v20M24 19.5v20M30 19.5v20" stroke="#8ba1bd" strokeWidth="1.8" strokeLinecap="round" />
      </>,
    );
  },
  recycleFull: (s) => {
    const g = gid('rf');
    return svg(
      s,
      <>
        <defs>{lin(g, ['#eef4fb', '#a8bdd6'], 0, 14, 0, 45)}</defs>
        <path d="M13.5 14c.6-6.5 6.2-10.5 10.8-7.3 3.6-4.6 10.6-2.6 10.7 7.3z" fill="#fff" stroke="#9aaabe" />
        <path d="M17.5 8l4 6M29 5.5l-2 8.5" stroke="#e6b450" strokeWidth="2" strokeLinecap="round" />
        <path d="M9 15h30l-3.2 27.3a3 3 0 0 1-3 2.7H15.2a3 3 0 0 1-3-2.7z" fill={`url(#${g})`} stroke="#7b91ad" />
        <rect x="6.5" y="12" width="35" height="6" rx="2.2" fill="#dde7f3" stroke="#7b91ad" />
        <path d="M18 22.5v17M24 22.5v17M30 22.5v17" stroke="#8ba1bd" strokeWidth="1.8" strokeLinecap="round" />
      </>,
    );
  },
  thispc: (s) => svg(s, monitor(['#4fb2ff', '#0f63c9'])),
  drive: (s) => {
    const g = gid('dv');
    return svg(
      s,
      <>
        <defs>{lin(g, ['#e9edf3', '#c3cbd6'], 0, 14, 0, 36)}</defs>
        <rect x="3" y="14" width="42" height="22" rx="3.5" fill={`url(#${g})`} stroke="#8d99a8" />
        <rect x="7.5" y="28" width="18" height="3.2" rx="1.6" fill="#38c95c" />
        <g transform="translate(32 18.5) scale(.2)">
          <rect x="4" y="4" width="19" height="19" fill="#0f6cbd" />
          <rect x="25" y="4" width="19" height="19" fill="#0f6cbd" />
          <rect x="4" y="25" width="19" height="19" fill="#0f6cbd" />
          <rect x="25" y="25" width="19" height="19" fill="#0f6cbd" />
        </g>
      </>,
    );
  },
  user: (s) =>
    svg(
      s,
      <>
        <circle cx="24" cy="24" r="21" fill="#cdd6e3" />
        <circle cx="24" cy="19" r="8" fill="#7b8797" />
        <path d="M9.5 37.5c3-7 8.4-10 14.5-10s11.5 3 14.5 10a20 20 0 0 1-29 0z" fill="#7b8797" />
      </>,
    ),
  // Generic web browser (original design, not a vendor logo).
  edge: (s) => {
    const g = gid('br');
    const glow = gid('bg');
    const shade = gid('bs');
    return svg(
      s,
      <>
        <defs>
          {lin(g, ['#43d6a0', '#1176d4'], 40, 6, 10, 42)}
          <radialGradient id={glow} cx="34" cy="13" r="18" gradientUnits="userSpaceOnUse">
            <stop stopColor="#7ef08a" stopOpacity=".9" />
            <stop offset="1" stopColor="#7ef08a" stopOpacity="0" />
          </radialGradient>
          {lin(shade, ['#0b4fa8', '#0b4fa800'], 0, 45, 0, 24)}
        </defs>
        <circle cx="24" cy="24" r="21" fill={`url(#${g})`} />
        <circle cx="24" cy="24" r="21" fill={`url(#${glow})`} />
        <path d="M3 24a21 21 0 0 0 42 0z" fill={`url(#${shade})`} />
        <g fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="1.8">
          <ellipse cx="24" cy="24" rx="8.5" ry="20.5" />
          <path d="M5 17.5h38M5 30.5h38M24 3.5v41" />
        </g>
      </>,
    );
  },
};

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
