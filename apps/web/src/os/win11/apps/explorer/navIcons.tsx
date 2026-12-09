/* Colourful 16px icons for the File Explorer navigation pane and Home page (original artwork). */
import type { ReactNode } from 'react';

const i16 = (body: ReactNode, size = 16) => (
  <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden>
    {body}
  </svg>
);

export const NavIcons: Record<string, (size?: number) => ReactNode> = {
  home: (s) =>
    i16(
      <>
        <path d="M7.3 1.8a1 1 0 0 1 1.4 0l5.6 5.1c.4.4.1 1.1-.5 1.1H13v5.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8h-.8c-.6 0-.9-.7-.5-1.1z" fill="#f7894a" />
        <path d="M3 8 8 3.4 13 8v5.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" fill="#fca468" />
        <rect x="6.5" y="9.5" width="3" height="5" rx=".6" fill="#c4521d" />
      </>,
      s,
    ),
  gallery: (s) =>
    i16(
      <>
        <rect x="1" y="2.5" width="14" height="11" rx="2" fill="#2b88e6" />
        <path d="M1 11.2 5 7.4l3 2.8 2-1.6 5 4v-.1a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 12.5z" fill="#cfe7ff" />
        <circle cx="11" cy="5.6" r="1.3" fill="#fff" />
      </>,
      s,
    ),
  desktop: (s) =>
    i16(
      <>
        <rect x="1" y="2" width="14" height="10" rx="1.5" fill="#1f7fdb" />
        <rect x="2" y="3" width="12" height="8" rx=".8" fill="#5fb3ff" />
        <rect x="4.5" y="13" width="7" height="1.6" rx=".8" fill="#6b7a8f" />
      </>,
      s,
    ),
  downloads: (s) =>
    i16(
      <>
        <path d="M8 1.5v8.3m0 0L4.6 6.4M8 9.8l3.4-3.4" stroke="#1c9e52" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <rect x="2.5" y="12.4" width="11" height="1.7" rx=".85" fill="#1c9e52" />
      </>,
      s,
    ),
  documents: (s) =>
    i16(
      <>
        <path d="M3.5 1h5.8L13 4.7V14a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1z" fill="#8aa1bd" />
        <path d="M9.3 1v2.7a1 1 0 0 0 1 1H13z" fill="#c9d6e6" />
        <path d="M5 8h6M5 10.2h6M5 12.4h4" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
      </>,
      s,
    ),
  pictures: (s) =>
    i16(
      <>
        <rect x="1" y="2.5" width="14" height="11" rx="1.6" fill="#1f8ae8" />
        <path d="M1 11.3 5.2 7.4 8.3 10l2-1.6 4.7 3.8v-.1a1.6 1.6 0 0 1-1.6 1.4H2.6A1.6 1.6 0 0 1 1 12z" fill="#0d5fb5" />
        <circle cx="11.2" cy="5.7" r="1.3" fill="#ffe680" />
      </>,
      s,
    ),
  music: (s) =>
    i16(
      <>
        <circle cx="8" cy="8" r="7" fill="#f2683c" />
        <path d="M6.3 11V5.4l4.4-1.1v5.3" stroke="#fff" strokeWidth="1.2" fill="none" strokeLinejoin="round" />
        <circle cx="5.3" cy="11" r="1.3" fill="#fff" />
        <circle cx="9.7" cy="9.6" r="1.3" fill="#fff" />
      </>,
      s,
    ),
  videos: (s) =>
    i16(
      <>
        <rect x="1" y="2.5" width="14" height="11" rx="2" fill="#8a4ee0" />
        <path d="m6.4 5.5 4.3 2.5-4.3 2.5z" fill="#fff" />
      </>,
      s,
    ),
  thispc: (s) =>
    i16(
      <>
        <rect x="1" y="2" width="14" height="9.5" rx="1.4" fill="#2f3b4c" />
        <rect x="2" y="3" width="12" height="7.5" rx=".7" fill="#38a3f5" />
        <path d="M6.2 11.5h3.6l.5 2H5.7z" fill="#8795a8" />
        <rect x="4.5" y="13.3" width="7" height="1.4" rx=".7" fill="#aab6c6" />
      </>,
      s,
    ),
  drive: (s) =>
    i16(
      <>
        <rect x="1" y="5" width="14" height="7" rx="1.4" fill="#d9dee6" stroke="#7d8898" strokeWidth=".8" />
        <rect x="2.6" y="9.2" width="5" height="1.2" rx=".6" fill="#2fbf5a" />
        <g fill="#0f6cbd">
          <rect x="10.4" y="6.4" width="1.6" height="1.6" />
          <rect x="12.3" y="6.4" width="1.6" height="1.6" />
          <rect x="10.4" y="8.3" width="1.6" height="1.6" />
          <rect x="12.3" y="8.3" width="1.6" height="1.6" />
        </g>
      </>,
      s,
    ),
  network: (s) =>
    i16(
      <>
        <rect x="1.5" y="1.5" width="13" height="8.5" rx="1.3" fill="#2f3b4c" />
        <rect x="2.5" y="2.5" width="11" height="6.5" rx=".6" fill="#38a3f5" />
        <path d="M8 10v2.5M3 12.5h10" stroke="#5a6a80" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="3" cy="13.4" r="1.2" fill="#5a6a80" />
        <circle cx="13" cy="13.4" r="1.2" fill="#5a6a80" />
      </>,
      s,
    ),
};
