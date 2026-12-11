import { useEffect, useMemo, useRef, useState } from 'react';
import * as fs from '../../../../kernel/vfs';
import type { FsNode } from '../../../../kernel/types';
import { useFileClipboard } from '../../../../kernel/clipboard';
import { nodeIcon, RenameBox } from '../../shell/Desktop';
import { DND_TYPE, fmtDate, fmtSize, run, typeName, deleteNodes } from '../../fileops';
import { Glyph } from '../../icons';

export type ViewMode = 'xl' | 'large' | 'medium' | 'small' | 'list' | 'details' | 'tiles';

export const displayName = (n: FsNode, showExt: boolean) => {
  if (showExt || n.kind === 'dir') return n.name;
  const dot = n.name.lastIndexOf('.');
  return dot > 0 ? n.name.slice(0, dot) : n.name;
};
export type SortKey = 'name' | 'modified' | 'type' | 'size';

export interface FileViewProps {
  items: FsNode[];
  view: ViewMode;
  sort: { key: SortKey; asc: boolean };
  onSort?: (key: SortKey) => void;
  selected: string[];
  onSelect: (ids: string[]) => void;
  onOpen: (n: FsNode) => void;
  onItemMenu?: (e: React.MouseEvent, ids: string[]) => void;
  onBgMenu?: (e: React.MouseEvent) => void;
  renaming?: string | null;
  onRenameDone?: () => void;
  /** Allow drag & drop to move files (disabled in file dialogs). */
  dnd?: boolean;
  showLocation?: boolean;
  emptyText?: string;
  trashView?: boolean;
  /** Show file name extensions (View > Show > File name extensions). */
  showExt?: boolean;
}

/** Details view sizes are always whole KB, rounded up, like Windows ("1 KB", "1,024 KB"). */
const kbSize = (b: number) => `${Math.ceil(b / 1024).toLocaleString('en-US')} KB`;

export function sortNodes(items: FsNode[], sort: { key: SortKey; asc: boolean }) {
  const dir = sort.asc ? 1 : -1;
  return [...items].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'dir' ? -1 : 1;
    let r = 0;
    if (sort.key === 'modified') r = a.modified - b.modified;
    else if (sort.key === 'size') r = fs.sizeOf(a) - fs.sizeOf(b);
    else if (sort.key === 'type') r = typeName(a).localeCompare(typeName(b));
    if (!r) r = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    return r * dir;
  });
}

export default function FileView(p: FileViewProps) {
  const sorted = useMemo(() => sortNodes(p.items, p.sort), [p.items, p.sort]);
  const ref = useRef<HTMLDivElement>(null);
  const anchor = useRef<string | null>(null);
  const [band, setBand] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [dropOn, setDropOn] = useState<string | null>(null);
  const clipMode = useFileClipboard((s) => s.mode);
  const clipIds = useFileClipboard((s) => s.ids);

  useEffect(() => {
    if (p.selected.length === 1) {
      ref.current?.querySelector(`[data-id="${p.selected[0]}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  }, [p.selected]);

  const clickItem = (e: React.MouseEvent | React.PointerEvent, id: string) => {
    if (e.shiftKey && anchor.current) {
      const a = sorted.findIndex((n) => n.id === anchor.current);
      const b = sorted.findIndex((n) => n.id === id);
      const [lo, hi] = a < b ? [a, b] : [b, a];
      p.onSelect(sorted.slice(lo, hi + 1).map((n) => n.id));
    } else if (e.ctrlKey || e.metaKey) {
      p.onSelect(p.selected.includes(id) ? p.selected.filter((x) => x !== id) : [...p.selected, id]);
      anchor.current = id;
    } else {
      if (!p.selected.includes(id) || e.type === 'click') p.onSelect([id]);
      anchor.current = id;
    }
  };

  const onBgDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.fv-item, .fv-header')) return;
    const host = ref.current!;
    const rect = host.getBoundingClientRect();
    const x0 = e.clientX - rect.left + host.scrollLeft;
    const y0 = e.clientY - rect.top + host.scrollTop;
    if (!e.ctrlKey) p.onSelect([]);
    const base = e.ctrlKey ? p.selected : [];
    const onMove = (ev: PointerEvent) => {
      const x1 = ev.clientX - rect.left + host.scrollLeft;
      const y1 = ev.clientY - rect.top + host.scrollTop;
      setBand({ x0, y0, x1, y1 });
      const l = Math.min(x0, x1) + rect.left - host.scrollLeft;
      const r = Math.max(x0, x1) + rect.left - host.scrollLeft;
      const t = Math.min(y0, y1) + rect.top - host.scrollTop;
      const b = Math.max(y0, y1) + rect.top - host.scrollTop;
      const hits: string[] = [];
      host.querySelectorAll<HTMLElement>('.fv-item').forEach((el) => {
        const ir = el.getBoundingClientRect();
        if (ir.left < r && ir.right > l && ir.top < b && ir.bottom > t) hits.push(el.dataset.id!);
      });
      p.onSelect([...new Set([...base, ...hits])]);
    };
    const onUp = () => {
      setBand(null);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
  };

  const dropInto = async (e: React.DragEvent, target: FsNode) => {
    e.preventDefault();
    e.stopPropagation();
    setDropOn(null);
    const raw = e.dataTransfer.getData(DND_TYPE);
    if (!raw || target.kind !== 'dir') return;
    const ids: string[] = JSON.parse(raw);
    if (ids.includes(target.id)) return;
    if (fs.trashDir()?.id === target.id) return deleteNodes(ids);
    for (const id of ids) {
      if (e.ctrlKey) await run(() => fs.copy(id, target.id));
      else await run(() => fs.move(id, target.id));
    }
  };

  const renderName = (n: FsNode) =>
    p.renaming === n.id ? (
      <RenameBox node={n} onDone={() => p.onRenameDone?.()} className={`w11-rename ${p.view === 'details' || p.view === 'list' ? 'inline' : ''}`} />
    ) : (
      <span className="fv-name">{p.trashView ? (n.meta.trashedName as string) ?? n.name : displayName(n, p.showExt !== false)}</span>
    );

  const iconSize = { xl: 192, large: 96, medium: 48, tiles: 48, small: 16, list: 16, details: 16 }[p.view];

  return (
    <div
      ref={ref}
      className={`fv fv-${p.view}`}
      tabIndex={-1}
      onPointerDown={onBgDown}
      onContextMenu={(e) => {
        if ((e.target as HTMLElement).closest('.fv-item')) return;
        e.preventDefault();
        p.onSelect([]);
        p.onBgMenu?.(e);
      }}
    >
      {p.view === 'details' && (
        <div className="fv-header">
          {(
            [
              ['name', 'Name'],
              ...(p.trashView ? [['location', 'Original location']] : p.showLocation ? [['location', 'Folder']] : []),
              ['modified', p.trashView ? 'Date deleted' : 'Date modified'],
              ['type', 'Type'],
              ['size', 'Size'],
            ] as [string, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              className={`fv-col fv-col-${k}`}
              onClick={() => k !== 'location' && p.onSort?.(k as SortKey)}
            >
              {label}
              {p.sort.key === k && <Glyph name={p.sort.asc ? 'chevronUp' : 'chevronDown'} size={10} className="fv-sort" />}
            </button>
          ))}
        </div>
      )}
      {sorted.length === 0 && <div className="fv-empty">{p.emptyText ?? 'This folder is empty.'}</div>}
      <div className="fv-items">
        {sorted.map((n) => {
          const sel = p.selected.includes(n.id);
          return (
            <div
              key={n.id}
              data-id={n.id}
              className={`fv-item ${sel ? 'sel' : ''} ${dropOn === n.id ? 'drop' : ''} ${clipMode === 'cut' && clipIds.includes(n.id) ? 'cut' : ''}`}
              draggable={p.dnd !== false && p.renaming !== n.id}
              onDragStart={(e) => {
                const ids = sel ? p.selected : [n.id];
                if (!sel) p.onSelect([n.id]);
                e.dataTransfer.setData(DND_TYPE, JSON.stringify(ids));
                e.dataTransfer.effectAllowed = 'copyMove';
              }}
              onDragOver={(e) => {
                if (n.kind === 'dir' && e.dataTransfer.types.includes(DND_TYPE)) {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = e.ctrlKey ? 'copy' : 'move';
                  setDropOn(n.id);
                }
              }}
              onDragLeave={() => setDropOn((d) => (d === n.id ? null : d))}
              onDrop={(e) => void dropInto(e, n)}
              onPointerDown={(e) => e.button === 0 && clickItem(e, n.id)}
              onClick={(e) => !e.ctrlKey && !e.shiftKey && p.selected.length > 1 && p.onSelect([n.id])}
              onDoubleClick={() => p.renaming !== n.id && p.onOpen(n)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const ids = sel ? p.selected : [n.id];
                if (!sel) p.onSelect([n.id]);
                p.onItemMenu?.(e, ids);
              }}
            >
              <span className="fv-icon">{nodeIcon(n, iconSize)}</span>
              {p.view === 'details' ? (
                <>
                  <span className="fv-col fv-col-name">{renderName(n)}</span>
                  {(p.trashView || p.showLocation) && (
                    <span className="fv-col fv-col-location">
                      {p.trashView
                        ? fs.getNode(n.meta.trashedFrom as string)?.name ?? '—'
                        : fs.getNode(n.parentId)?.name ?? ''}
                    </span>
                  )}
                  <span className="fv-col fv-col-modified">
                    {fmtDate(p.trashView ? ((n.meta.trashedAt as number) ?? n.modified) : n.modified)}
                  </span>
                  <span className="fv-col fv-col-type">{typeName(n)}</span>
                  <span className="fv-col fv-col-size">{n.kind === 'file' ? kbSize(fs.sizeOf(n)) : ''}</span>
                </>
              ) : p.view === 'tiles' ? (
                <span className="fv-tile-text">
                  {renderName(n)}
                  <small>{typeName(n)}</small>
                  {n.kind === 'file' && <small>{fmtSize(fs.sizeOf(n))}</small>}
                </span>
              ) : (
                renderName(n)
              )}
            </div>
          );
        })}
      </div>
      {band && (
        <div
          className="w11-band"
          style={{
            position: 'absolute',
            left: Math.min(band.x0, band.x1),
            top: Math.min(band.y0, band.y1),
            width: Math.abs(band.x1 - band.x0),
            height: Math.abs(band.y1 - band.y0),
          }}
        />
      )}
    </div>
  );
}
