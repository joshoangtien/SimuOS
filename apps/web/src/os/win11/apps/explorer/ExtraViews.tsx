import { useMemo } from 'react';
import * as fs from '../../../../kernel/vfs';
import type { FsNode } from '../../../../kernel/types';
import { kernelConfig } from '../../../../kernel/apps';
import { Glyph, isImageName } from '../../icons';
import { nodeIcon } from '../../shell/Desktop';
import { fmtDate, fmtSize, typeName } from '../../fileops';
import { winPaths } from '../../paths';
import { NavIcons } from './navIcons';
import { displayName } from './FileView';

/** All pictures under the user folder, used by Gallery. */
export function useGalleryItems() {
  const nodes = fs.useVfs((s) => s.nodes);
  const home = kernelConfig().homePath;
  return useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.kind === 'file' && isImageName(n.name) && n.content?.startsWith('data:') && !fs.isInTrash(n.id) && fs.pathOf(n.id).startsWith(home + '/'))
        .sort((a, b) => b.modified - a.modified),
    [nodes, home],
  );
}

export function GalleryView(p: {
  items: FsNode[];
  selected: string[];
  onSelect: (ids: string[]) => void;
  onOpen: (n: FsNode) => void;
  onItemMenu: (e: React.MouseEvent, ids: string[]) => void;
}) {
  const groups = useMemo(() => {
    const m = new Map<string, FsNode[]>();
    for (const n of p.items) {
      const k = new Date(n.modified).toLocaleString('en-US', { month: 'long', year: 'numeric' });
      m.set(k, [...(m.get(k) ?? []), n]);
    }
    return [...m];
  }, [p.items]);
  return (
    <div className="xp-gallery" onPointerDown={(e) => e.target === e.currentTarget && p.onSelect([])}>
      {groups.length === 0 && <div className="xp-empty">Pictures you add to your Pictures folder will show up here.</div>}
      {groups.map(([month, list]) => (
        <section key={month}>
          <h3>{month}</h3>
          <div className="xp-gal-grid">
            {list.map((n) => (
              <div
                key={n.id}
                className={`xp-gal-item ${p.selected.includes(n.id) ? 'sel' : ''}`}
                title={n.name}
                onClick={(e) =>
                  p.onSelect(e.ctrlKey ? (p.selected.includes(n.id) ? p.selected.filter((x) => x !== n.id) : [...p.selected, n.id]) : [n.id])
                }
                onDoubleClick={() => p.onOpen(n)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (!p.selected.includes(n.id)) p.onSelect([n.id]);
                  p.onItemMenu(e, p.selected.includes(n.id) ? p.selected : [n.id]);
                }}
              >
                <img src={n.content!} alt="" draggable={false} style={{ transform: n.meta.rotation ? `rotate(${n.meta.rotation}deg)` : undefined }} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function NetworkView() {
  return (
    <div className="xp-network">
      <div className="xp-infobar">
        <Glyph name="info" size={16} />
        Network discovery is turned off. Network computers and devices are not visible.
      </div>
      <div className="xp-empty">No network devices found.</div>
    </div>
  );
}

/** Details pane (Alt+Shift+P). */
export function DetailsPane({ selected, locNode, locName, showExt }: { selected: string[]; locNode?: FsNode; locName: string; showExt: boolean }) {
  fs.useVfs((s) => s.rev);
  const n = selected.length === 1 ? fs.getNode(selected[0]) : undefined;
  if (!n) {
    return (
      <aside className="xp-details">
        <div className="xp-details-hero">{locNode ? nodeIcon(locNode, 96) : NavIcons.home(96)}</div>
        <div className="xp-details-name">{selected.length > 1 ? `${selected.length} items selected` : locName}</div>
        <p className="xp-details-hint">
          {selected.length > 1 ? 'Select a single file to see its details.' : 'Select a single file to get more information and share your cloud content.'}
        </p>
      </aside>
    );
  }
  const img = isImageName(n.name) && n.content?.startsWith('data:');
  const rows: [string, string][] = [
    ['Type', typeName(n)],
    ...(n.kind === 'file' ? ([['Size', fmtSize(fs.sizeOf(n))]] as [string, string][]) : []),
    ['File location', winPaths.display(fs.pathOf(n.parentId!))],
    ['Date modified', fmtDate(n.modified)],
    ['Date created', fmtDate(n.created)],
  ];
  return (
    <aside className="xp-details">
      <div className="xp-details-hero">
        {img ? <img src={n.content!} alt="" style={{ transform: n.meta.rotation ? `rotate(${n.meta.rotation}deg)` : undefined }} /> : nodeIcon(n, 96)}
      </div>
      <div className="xp-details-name">{displayName(n, showExt)}</div>
      <div className="xp-details-sec">Details</div>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
