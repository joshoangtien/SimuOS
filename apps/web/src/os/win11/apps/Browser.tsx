import { useEffect, useRef, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import type { AppProps } from '../../../kernel/types';
import { setWindowArgs, setWindowTitle } from '../../../kernel/windows';
import { useSetting } from '../../../kernel/settings';
import { useClock } from '../shell/useClock';
import { Glyph } from '../icons';
import './apps.css';

const NEWTAB = 'edge://newtab';
const QUICK_LINKS = [
  { name: 'Wikipedia', url: 'https://www.wikipedia.org' },
  { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/export/embed.html' },
  { name: 'Example', url: 'https://example.com' },
  { name: 'MDN', url: 'https://developer.mozilla.org' },
];

function normalize(input: string): string {
  const t = input.trim();
  if (!t) return NEWTAB;
  if (t.startsWith('edge://') || t.startsWith('file://')) return t;
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(t)) return 'https://' + t;
  return `https://duckduckgo.com/?q=${encodeURIComponent(t)}`;
}

export default function Browser({ win, args }: AppProps) {
  const fileNode = fs.useNode(args.nodeId);
  const initial = fileNode ? `file://${fs.pathOf(fileNode.id)}` : ((args.url as string) ?? NEWTAB);
  const [hist, setHist] = useState({ stack: [initial], i: 0 });
  const url = hist.stack[hist.i];
  const [addr, setAddr] = useState(url);
  const [loading, setLoading] = useState(false);
  const [theme] = useSetting('win.theme', 'light');
  const frame = useRef<HTMLIFrameElement>(null);

  const isFile = url.startsWith('file://');
  const fileContent = isFile ? fs.resolvePath(url.slice(7))?.content ?? null : null;

  useEffect(() => {
    setAddr(url === NEWTAB ? '' : url);
    setWindowArgs(win.id, { url });
    const host = url === NEWTAB ? 'New tab' : isFile ? url.split('/').pop() : url.replace(/^https?:\/\//, '').split('/')[0];
    setWindowTitle(win.id, `${host} - Edge`);
    setLoading(!isFile && url !== NEWTAB);
  }, [url, win.id, isFile]);

  const go = (u: string) => setHist((h) => ({ stack: [...h.stack.slice(0, h.i + 1), normalize(u)], i: h.i + 1 }));

  return (
    <div className={`br ${theme}`}>
      <div className="br-bar">
        <button className="w11-icon-btn" disabled={hist.i === 0} onClick={() => setHist({ ...hist, i: hist.i - 1 })}>
          <Glyph name="back" />
        </button>
        <button className="w11-icon-btn" disabled={hist.i >= hist.stack.length - 1} onClick={() => setHist({ ...hist, i: hist.i + 1 })}>
          <Glyph name="forward" />
        </button>
        <button
          className="w11-icon-btn"
          onClick={() => {
            if (frame.current) frame.current.src = frame.current.src;
          }}
        >
          <Glyph name="refresh" />
        </button>
        <button className="w11-icon-btn" onClick={() => go(NEWTAB)}>
          <Glyph name="home" />
        </button>
        <form
          className="br-addr"
          onSubmit={(e) => {
            e.preventDefault();
            go(addr);
          }}
        >
          <Glyph name={isFile ? 'info' : 'lock'} size={12} />
          <input value={addr} placeholder="Search or enter web address" onChange={(e) => setAddr(e.target.value)} onFocus={(e) => e.target.select()} />
        </form>
        {!isFile && url !== NEWTAB && (
          <a className="w11-icon-btn" href={url} target="_blank" rel="noreferrer" title="Open in a real browser tab">
            <Glyph name="open" />
          </a>
        )}
      </div>
      {loading && <div className="br-progress" />}
      <div className="br-view">
        {url === NEWTAB ? (
          <NewTab onGo={go} />
        ) : isFile ? (
          fileContent !== null ? (
            <iframe title="file" sandbox="allow-scripts" srcDoc={fileContent} />
          ) : (
            <div className="br-error">
              <h2>Your file couldn't be accessed</h2>
              <p>It may have been moved, edited, or deleted.</p>
            </div>
          )
        ) : (
          <>
            <iframe
              ref={frame}
              title="web"
              src={url}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              referrerPolicy="no-referrer"
              onLoad={() => setLoading(false)}
            />
            <div className="br-hint">
              Some websites refuse to be displayed inside another page. If it stays blank, use{' '}
              <a href={url} target="_blank" rel="noreferrer">
                open in a real tab
              </a>
              .
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function NewTab({ onGo }: { onGo: (u: string) => void }) {
  const [q, setQ] = useState('');
  const now = useClock(60000);
  return (
    <div className="br-newtab">
      <div className="br-nt-time">{now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</div>
      <form
        className="br-nt-search"
        onSubmit={(e) => {
          e.preventDefault();
          onGo(q);
        }}
      >
        <Glyph name="search" size={18} />
        <input autoFocus placeholder="Search the web" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      <div className="br-nt-links">
        {QUICK_LINKS.map((l) => (
          <button key={l.url} onClick={() => onGo(l.url)}>
            <span>{l.name[0]}</span>
            {l.name}
          </button>
        ))}
      </div>
    </div>
  );
}
