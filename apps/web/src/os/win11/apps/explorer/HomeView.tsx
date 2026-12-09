import { useMemo, useRef, useState } from 'react';
import * as fs from '../../../../kernel/vfs';
import type { FsNode } from '../../../../kernel/types';
import { kernelConfig } from '../../../../kernel/apps';
import { Glyph, fileIconFor, isImageName } from '../../icons';
import { nodeIcon } from '../../shell/Desktop';
import { displayName } from './FileView';
import type { Loc } from './NavPane';

export type HomeTab = 'recent' | 'favorites' | 'shared';

export const accessedAt = (n: FsNode) => Math.max((n.meta.accessed as number) || 0, n.modified);

/** "12/9/2026 11:34 PM" like File Explorer. */
export const fmtShort = (t: number) =>
  new Date(t)
    .toLocaleString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    .replace(',', '');

/** Location shown under a file name: relative to the user folder, else from the drive. */
export function shortLocation(n: FsNode) {
  const home = fs.resolvePath(kernelConfig().homePath);
  const parts: string[] = [];
  let p = fs.getNode(n.parentId);
  while (p && p.id !== home?.id) {
    parts.unshift(p.name || 'Local Disk (C:)');
    p = fs.getNode(p.parentId);
  }
  return parts.join('\\');
}

/** Files shown on Home: everything under the user folder, newest activity first. */
export function useRecentFiles(limit = 60) {
  const nodes = fs.useVfs((s) => s.nodes);
  const home = kernelConfig().homePath;
  return useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.kind === 'file' && !n.meta.hidden && !fs.isInTrash(n.id) && fs.pathOf(n.id).startsWith(home + '/'))
        .sort((a, b) => accessedAt(b) - accessedAt(a))
        .slice(0, limit),
    [nodes, home, limit],
  );
}

function reason(n: FsNode) {
  const loc = shortLocation(n);
  if (loc === 'Downloads' || loc.startsWith('Downloads\\')) return { icon: 'arrowDownload', text: 'You recently downloaded this' };
  if ((n.meta.accessed as number) >= n.modified) return { icon: 'openExternal', text: 'You recently opened this' };
  return { icon: 'edited', text: 'You recently edited this' };
}

interface Props {
  tab: HomeTab;
  onTab: (t: HomeTab) => void;
  items: FsNode[];
  showExt: boolean;
  selected: string[];
  onSelect: (ids: string[]) => void;
  onOpen: (n: FsNode) => void;
  onLocate: (n: FsNode) => void;
  onItemMenu: (e: React.MouseEvent, ids: string[]) => void;
  onNav: (l: Loc) => void;
}

export default function HomeView(p: Props) {
  const recent = useRecentFiles(12);
  const [recOpen, setRecOpen] = useState(true);
  const [listOpen, setListOpen] = useState(true);
  const strip = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => strip.current?.scrollBy({ left: dir * strip.current.clientWidth * 0.8, behavior: 'smooth' });

  const pick = (e: React.MouseEvent, id: string) => {
    if (e.ctrlKey) p.onSelect(p.selected.includes(id) ? p.selected.filter((x) => x !== id) : [...p.selected, id]);
    else p.onSelect([id]);
  };
  const ctx = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    const ids = p.selected.includes(id) ? p.selected : [id];
    if (!p.selected.includes(id)) p.onSelect([id]);
    p.onItemMenu(e, ids);
  };

  return (
    <div className="xp-home" onPointerDown={(e) => e.target === e.currentTarget && p.onSelect([])}>
      <div className="xp-sec-head">
        <button className={`xp-sec-toggle ${recOpen ? 'open' : ''}`} onClick={() => setRecOpen(!recOpen)}>
          <Glyph name="chevronRight" size={12} />
        </button>
        <span className="xp-sec-title">Recommended</span>
        {recOpen && (
          <span className="xp-sec-arrows">
            <button onClick={() => scroll(-1)} title="Previous">
              <Glyph name="chevronLeft" size={14} />
            </button>
            <button onClick={() => scroll(1)} title="Next">
              <Glyph name="chevronRight" size={14} />
            </button>
          </span>
        )}
      </div>
      {recOpen && (
        <div className="xp-rec" ref={strip}>
          {recent.length === 0 && <div className="xp-empty">Files you open or download will show up here.</div>}
          {recent.map((n) => {
            const r = reason(n);
            const img = isImageName(n.name) && n.content?.startsWith('data:');
            return (
              <div
                key={n.id}
                className={`xp-card ${p.selected.includes(n.id) ? 'sel' : ''}`}
                onClick={(e) => pick(e, n.id)}
                onDoubleClick={() => p.onOpen(n)}
                onContextMenu={(e) => ctx(e, n.id)}
              >
                <div className="xp-card-head">
                  <Glyph name={r.icon} size={16} />
                  <div>
                    <div className="xp-card-why">{r.text}</div>
                    <small>{fmtShort(accessedAt(n))}</small>
                  </div>
                </div>
                <div className="xp-card-thumb">
                  {img ? (
                    <img src={n.content!} alt="" draggable={false} style={{ transform: n.meta.rotation ? `rotate(${n.meta.rotation}deg)` : undefined }} />
                  ) : (
                    fileIconFor(n.name, 96)
                  )}
                </div>
                <div className="xp-card-foot">
                  {fileIconFor(n.name, 16)}
                  <div>
                    <div className="xp-card-name">{displayName(n, p.showExt)}</div>
                    <small>{shortLocation(n) || 'Home'}</small>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="xp-sec-head">
        <button className={`xp-sec-toggle ${listOpen ? 'open' : ''}`} onClick={() => setListOpen(!listOpen)}>
          <Glyph name="chevronRight" size={12} />
        </button>
        <div className="xp-pills">
          {(
            [
              ['recent', 'Recent', 'clock'],
              ['favorites', 'Favorites', 'star'],
              ['shared', 'Shared', 'people'],
            ] as [HomeTab, string, string][]
          ).map(([k, label, icon]) => (
            <button key={k} className={`xp-pill ${p.tab === k ? 'on' : ''}`} onClick={() => p.onTab(k)}>
              <Glyph name={icon} size={16} /> {label}
            </button>
          ))}
        </div>
      </div>
      {listOpen && (
        <div className="xp-hlist">
          <div className="xp-hrow head">
            <span />
            <span>Name</span>
            <span />
            <span>Date accessed</span>
            <span>Activity</span>
          </div>
          {p.items.length === 0 && (
            <div className="xp-empty">
              {p.tab === 'recent'
                ? "After you've opened some files, we'll show the most recent ones here."
                : p.tab === 'favorites'
                  ? "After you've favorited some files, we'll show them here."
                  : 'Files that you share or that others share with you will show here. Sign in to OneDrive to share files.'}
            </div>
          )}
          {p.items.map((n) => (
            <div
              key={n.id}
              className={`xp-hrow ${p.selected.includes(n.id) ? 'sel' : ''}`}
              onClick={(e) => pick(e, n.id)}
              onDoubleClick={() => p.onOpen(n)}
              onContextMenu={(e) => ctx(e, n.id)}
            >
              <span className="xp-hrow-icon">{nodeIcon(n, 32)}</span>
              <span className="xp-hrow-name">
                <span>{displayName(n, p.showExt)}</span>
                <small>{shortLocation(n) || 'Home'}</small>
              </span>
              <span className="xp-hrow-actions">
                <button title="Open file location" onClick={(e) => (e.stopPropagation(), p.onLocate(n))}>
                  <Glyph name="folderOpen" size={16} />
                </button>
                <button
                  title={n.meta.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                  className={n.meta.favorite ? 'on' : ''}
                  onClick={(e) => (e.stopPropagation(), fs.updateMeta(n.id, { favorite: !n.meta.favorite }))}
                >
                  <Glyph name="star" size={16} />
                </button>
                <button title="See more" onClick={(e) => ctx(e, n.id)}>
                  <Glyph name="more" size={16} />
                </button>
              </span>
              <span className="xp-hrow-date">{fmtShort(accessedAt(n))}</span>
              <span className="xp-hrow-act" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
