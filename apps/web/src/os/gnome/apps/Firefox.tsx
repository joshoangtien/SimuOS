import { useEffect, useRef, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import type { AppProps } from '../../../kernel/types';
import { setWindowArgs, setWindowTitle } from '../../../kernel/windows';
import { HeaderTitle } from '../shell/WindowFrame';
import { Sym } from '../icons';
import { openPopover } from '../ui';
import './apps.css';

const NEWTAB = 'about:newtab';
const TOP_SITES = [
  { name: 'Wikipedia', url: 'https://www.wikipedia.org', color: '#636466' },
  { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/export/embed.html', color: '#7ebc6f' },
  { name: 'Example', url: 'https://example.com', color: '#4a6ee0' },
  { name: 'MDN', url: 'https://developer.mozilla.org', color: '#1b1b1b' },
  { name: 'Ubuntu Docs', url: 'https://help.ubuntu.com', color: '#e95420' },
  { name: 'Hacker News', url: 'https://news.ycombinator.com', color: '#ff6600' },
];

interface Tab {
  id: string;
  stack: string[];
  i: number;
  loading: boolean;
  key: number;
}

function normalize(input: string): string {
  const t = input.trim();
  if (!t) return NEWTAB;
  if (t.startsWith('about:') || t.startsWith('file://')) return t;
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(t)) return 'https://' + t;
  return `https://duckduckgo.com/?q=${encodeURIComponent(t)}`;
}

const host = (u: string) => (u === NEWTAB ? 'New Tab' : u.startsWith('file://') ? u.split('/').pop()! : u.replace(/^https?:\/\//, '').split('/')[0]);
const mkTab = (url: string): Tab => ({ id: crypto.randomUUID(), stack: [url], i: 0, loading: !url.startsWith('about:') && !url.startsWith('file://'), key: 0 });

export default function Firefox({ win, args }: AppProps) {
  const fileNode = fs.getNode(args.nodeId);
  const initial = fileNode ? `file://${fs.pathOf(fileNode.id)}` : ((args.url as string) ?? NEWTAB);
  const [tabs, setTabs] = useState<Tab[]>(() => ((args.tabs as string[]) ?? [initial]).map(mkTab));
  const [activeId, setActiveId] = useState(() => tabs[Math.min(Number(args.active ?? 0), tabs.length - 1)].id);
  const tab = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const url = tab.stack[tab.i];
  const [addr, setAddr] = useState(url === NEWTAB ? '' : url);
  const addrRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAddr(url === NEWTAB ? '' : url);
    setWindowTitle(win.id, `${host(url)} — Mozilla Firefox`);
    setWindowArgs(win.id, { tabs: tabs.map((t) => t.stack[t.i]), active: tabs.findIndex((t) => t.id === tab.id) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, tab.id, tabs.length, win.id]);

  const patch = (id: string, p: Partial<Tab>) => setTabs((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const go = (input: string) => {
    const u = normalize(input);
    patch(tab.id, { stack: [...tab.stack.slice(0, tab.i + 1), u], i: tab.i + 1, loading: !u.startsWith('about:') && !u.startsWith('file://') });
  };
  const newTab = (u = NEWTAB) => {
    const t = mkTab(u);
    setTabs((ts) => [...ts, t]);
    setActiveId(t.id);
    requestAnimationFrame(() => addrRef.current?.focus());
  };
  const closeTab = (id: string) => {
    if (tabs.length === 1) return patch(id, { stack: [NEWTAB], i: 0, loading: false });
    const i = tabs.findIndex((t) => t.id === id);
    const next = tabs.filter((t) => t.id !== id);
    setTabs(next);
    if (id === activeId) setActiveId(next[Math.min(i, next.length - 1)].id);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (e.ctrlKey && k === 't') (e.preventDefault(), newTab());
    else if (e.ctrlKey && k === 'w') (e.preventDefault(), closeTab(tab.id));
    else if (e.ctrlKey && k === 'l') (e.preventDefault(), addrRef.current?.select());
    else if (e.ctrlKey && e.key === 'Tab') {
      e.preventDefault();
      const i = tabs.findIndex((t) => t.id === tab.id);
      setActiveId(tabs[(i + (e.shiftKey ? -1 : 1) + tabs.length) % tabs.length].id);
    } else if (e.key === 'F5' || (e.ctrlKey && k === 'r')) {
      e.preventDefault();
      patch(tab.id, { key: tab.key + 1, loading: !url.startsWith('about:') });
    }
  };

  const isFile = url.startsWith('file://');
  const fileContent = isFile ? (fs.resolvePath(url.slice(7))?.content ?? null) : null;

  return (
    <div className="ffx" onKeyDown={onKey}>
      <HeaderTitle>
        <div className="ffx-tabs gn-hb-nodrag">
          {tabs.map((t) => (
            <div
              key={t.id}
              className={`ffx-tab ${t.id === tab.id ? 'on' : ''}`}
              onPointerDown={() => setActiveId(t.id)}
              onAuxClick={(e) => e.button === 1 && closeTab(t.id)}
              title={t.stack[t.i]}
            >
              {t.loading ? <span className="gn-spinner tiny" /> : <Sym name={t.stack[t.i] === NEWTAB ? 'globe' : 'globe'} size={14} />}
              <span className="ffx-tab-title">{host(t.stack[t.i])}</span>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(t.id);
                }}
              >
                <Sym name="close" size={10} weight={2} />
              </button>
            </div>
          ))}
          <button className="ffx-newtab" title="New Tab (Ctrl+T)" onClick={() => newTab()}>
            <Sym name="plus" size={14} />
          </button>
        </div>
      </HeaderTitle>
      <div className="ffx-bar">
        <button className="ffx-btn" disabled={tab.i === 0} onClick={() => patch(tab.id, { i: tab.i - 1 })} title="Back">
          <Sym name="back" />
        </button>
        <button className="ffx-btn" disabled={tab.i >= tab.stack.length - 1} onClick={() => patch(tab.id, { i: tab.i + 1 })} title="Forward">
          <Sym name="forward" />
        </button>
        <button className="ffx-btn" onClick={() => patch(tab.id, { key: tab.key + 1, loading: !url.startsWith('about:') && !isFile })} title="Reload">
          {tab.loading ? <Sym name="close" /> : <Sym name="refresh" />}
        </button>
        <form
          className="ffx-url"
          onSubmit={(e) => {
            e.preventDefault();
            go(addr);
            addrRef.current?.blur();
          }}
        >
          <Sym name={url.startsWith('https://') ? 'lock' : isFile ? 'documents' : 'search'} size={14} />
          <input ref={addrRef} value={addr} placeholder="Search with DuckDuckGo or enter address" onChange={(e) => setAddr(e.target.value)} onFocus={(e) => e.target.select()} spellCheck={false} />
          {!isFile && url !== NEWTAB && (
            <a href={url} target="_blank" rel="noreferrer" title="Open in a real browser tab">
              <Sym name="external" size={14} />
            </a>
          )}
        </form>
        <button className="ffx-btn" title="Bookmarks" onClick={(e) => openPopover(e.currentTarget, TOP_SITES.map((s) => ({ label: s.name, onClick: () => go(s.url) })))}>
          <Sym name="bookmark" />
        </button>
        <button
          className="ffx-btn"
          title="Open application menu"
          onClick={(e) =>
            openPopover(e.currentTarget, [
              { label: 'New tab', shortcut: 'Ctrl+T', onClick: () => newTab() },
              { label: 'Close tab', shortcut: 'Ctrl+W', onClick: () => closeTab(tab.id) },
              { separator: true },
              { label: 'Open in real browser', disabled: isFile || url === NEWTAB, onClick: () => window.open(url, '_blank', 'noopener') },
              { label: 'Copy link', disabled: url === NEWTAB, onClick: () => void navigator.clipboard?.writeText(url) },
            ])
          }
        >
          <Sym name="menu" />
        </button>
      </div>
      {tab.loading && <div className="ffx-progress" />}
      <div className="ffx-view">
        {url === NEWTAB ? (
          <NewTab onGo={go} />
        ) : isFile ? (
          fileContent !== null ? (
            <iframe key={tab.key} title="file" sandbox="allow-scripts" srcDoc={fileContent.startsWith('data:') ? `<img src="${fileContent}" style="max-width:100%">` : fileContent} />
          ) : (
            <div className="ffx-error">
              <h1>File not found</h1>
              <p>Firefox can’t find the file at {url.slice(7)}.</p>
            </div>
          )
        ) : (
          <>
            <iframe
              key={`${tab.id}-${tab.key}-${url}`}
              title="web"
              src={url}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              referrerPolicy="no-referrer"
              onLoad={() => patch(tab.id, { loading: false })}
            />
            <div className="ffx-hint">
              Some websites refuse to be shown inside another page. If it stays blank,{' '}
              <a href={url} target="_blank" rel="noreferrer">
                open it in a real tab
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
  return (
    <div className="ffx-newtabpage">
      <div className="ffx-brand">
        <span className="ffx-brand-icon">
          <svg width="56" height="56" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="26" fill="#ff7a2f" />
            <circle cx="35" cy="30" r="15" fill="#5b3cc4" />
          </svg>
        </span>
        <b>Firefox</b>
      </div>
      <form
        className="ffx-nt-search"
        onSubmit={(e) => {
          e.preventDefault();
          onGo(q);
        }}
      >
        <Sym name="search" size={18} />
        <input autoFocus placeholder="Search with DuckDuckGo or enter address" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      <div className="ffx-topsites">
        {TOP_SITES.map((s) => (
          <button key={s.url} onClick={() => onGo(s.url)}>
            <span style={{ background: s.color }}>{s.name[0]}</span>
            {s.name}
          </button>
        ))}
      </div>
    </div>
  );
}
