import { useEffect, useMemo, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import { useUi, showDialog } from '../ui';
import { Glyph } from '../icons';
import NavPane, { type Loc } from '../apps/explorer/NavPane';
import FileView from '../apps/explorer/FileView';
import { specialDir, newFolder, run } from '../fileops';
import { winPaths } from '../paths';
import '../apps/explorer/explorer.css';

export default function FileDialog() {
  const spec = useUi((s) => s.fileDialog);
  if (!spec) return null;
  return <FileDialogInner key={spec.mode + (spec.defaultName ?? '')} />;
}

function FileDialogInner() {
  const spec = useUi((s) => s.fileDialog)!;
  const startDir =
    (spec.startDir && fs.getNode(spec.startDir)?.kind === 'dir' ? spec.startDir : undefined) ?? specialDir('Documents')?.id ?? fs.ROOT_ID;
  const [loc, setLoc] = useState<Loc>(startDir);
  const [name, setName] = useState(spec.defaultName ?? '');
  const [selected, setSelected] = useState<string[]>([]);
  const [filterIdx, setFilterIdx] = useState(0);
  const [renaming, setRenaming] = useState<string | null>(null);
  fs.useVfs((s) => s.rev);

  const filters = spec.filters?.length ? spec.filters : [{ label: 'All files (*.*)', exts: [] }];
  const filter = filters[filterIdx];
  const dirId = loc === 'home' || loc === 'thispc' ? null : loc;

  const items = useMemo(() => {
    if (!dirId) return [];
    return fs
      .listDir(dirId)
      .filter((n) => !n.meta.hidden && (n.kind === 'dir' || !filter.exts.length || filter.exts.includes(fs.extOf(n.name))));
    // eslint-disable-next-line
  }, [dirId, filter, fs.useVfs.getState().rev]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && spec.resolve(null);
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [spec]);

  const nav = (l: Loc) => {
    if (l === 'home') l = specialDir('Documents')?.id ?? fs.ROOT_ID;
    if (l === 'thispc') l = fs.ROOT_ID;
    setLoc(l);
    setSelected([]);
  };

  const confirm = async () => {
    if (!dirId) return;
    let n = name.trim();
    if (!n) return;
    // A typed path like "C:\foo\bar.txt" or "sub\file.txt"
    if (/[\\/]/.test(n)) {
      const full = winPaths.toPosix(n, fs.pathOf(dirId));
      const t = fs.resolvePath(full);
      if (t?.kind === 'dir') return nav(t.id);
      const parent = fs.resolvePath(full.slice(0, full.lastIndexOf('/')) || '/');
      if (!parent) return;
      return finish(parent.id, full.slice(full.lastIndexOf('/') + 1));
    }
    const existing = fs.findChild(dirId, n);
    if (existing?.kind === 'dir') return nav(existing.id);
    if (spec.mode === 'save' && filter.exts.length && !n.includes('.')) n += '.' + filter.exts[0];
    return finish(dirId, n);
  };

  const finish = async (parentId: string, fileName: string) => {
    const existing = fs.findChild(parentId, fileName);
    if (spec.mode === 'open') {
      if (!existing || existing.kind !== 'file') {
        await showDialog({
          title: 'Open',
          message: `${fileName}\nFile not found.\nCheck the file name and try again.`,
          icon: 'warning',
          buttons: [{ id: 'ok', label: 'OK', primary: true }],
        });
        return;
      }
      return spec.resolve({ dirId: parentId, name: fileName, nodeId: existing.id });
    }
    if (existing) {
      if (existing.kind === 'dir') return;
      const r = await showDialog({
        title: 'Confirm Save As',
        message: `${fileName} already exists.\nDo you want to replace it?`,
        icon: 'warning',
        buttons: [
          { id: 'yes', label: 'Yes', primary: true },
          { id: 'no', label: 'No' },
        ],
      });
      if (r !== 'yes') return;
      return spec.resolve({ dirId: parentId, name: fileName, nodeId: existing.id });
    }
    spec.resolve({ dirId: parentId, name: fileName });
  };

  return (
    <div className="w11-dialog-bg" onPointerDown={(e) => e.stopPropagation()}>
      <div className="w11-filedlg">
        <div className="w11-filedlg-title">
          <span>{spec.title ?? (spec.mode === 'open' ? 'Open' : 'Save As')}</span>
          <button className="cap close" onClick={() => spec.resolve(null)}>
            <Glyph name="chromeClose" size={10} weight={1} />
          </button>
        </div>
        <div className="xp-addr-row">
          <button className="xp-nav" disabled={!dirId || dirId === fs.ROOT_ID} onClick={() => dirId && nav(fs.getNode(dirId)?.parentId ?? fs.ROOT_ID)}>
            <Glyph name="up" />
          </button>
          <div className="xp-addr">
            <span className="xp-addr-plain">{dirId ? winPaths.display(fs.pathOf(dirId)) : ''}</span>
          </div>
          <button
            className="xp-cmd"
            disabled={!dirId}
            onClick={() =>
              dirId &&
              void run(() => {
                const n = newFolder(dirId);
                setSelected([n.id]);
                setRenaming(n.id);
              })
            }
          >
            <Glyph name="newFolder" /> New folder
          </button>
        </div>
        <div className="xp-body">
          <NavPane current={loc} onNav={nav} compact />
          <div className="xp-content">
            <FileView
              items={items}
              view="details"
              sort={{ key: 'name', asc: true }}
              selected={selected}
              dnd={false}
              renaming={renaming}
              onRenameDone={() => setRenaming(null)}
              onSelect={(ids) => {
                setSelected(ids);
                const n = fs.getNode(ids[0]);
                if (n?.kind === 'file') setName(n.name);
              }}
              onOpen={(n) => (n.kind === 'dir' ? nav(n.id) : void finish(n.parentId!, n.name))}
            />
          </div>
        </div>
        <div className="w11-filedlg-foot">
          <label>
            File name:
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void confirm()}
            />
          </label>
          <select value={filterIdx} onChange={(e) => setFilterIdx(Number(e.target.value))}>
            {filters.map((f, i) => (
              <option key={i} value={i}>
                {f.label}
              </option>
            ))}
          </select>
          <div className="w11-filedlg-btns">
            <button className="w11-btn accent" onClick={() => void confirm()} disabled={!name.trim()}>
              {spec.mode === 'open' ? 'Open' : 'Save'}
            </button>
            <button className="w11-btn" onClick={() => spec.resolve(null)}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
