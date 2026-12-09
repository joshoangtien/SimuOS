import { useEffect, useMemo, useRef, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import { useUi } from '../ui';
import { NodeIcon, Sym } from '../icons';
import { fmtDate, fmtSize, homeDir, run, xdgDir } from '../fileops';
import { alertDialog, showDialog } from '../ui';

export default function FileChooser() {
  const spec = useUi((s) => s.fileChooser);
  if (!spec) return null;
  return <Chooser key={spec.mode + (spec.startDir ?? '')} />;
}

function Chooser() {
  const spec = useUi((s) => s.fileChooser)!;
  const home = homeDir();
  const [dir, setDir] = useState(spec.startDir && fs.getNode(spec.startDir) ? spec.startDir : home.id);
  const [name, setName] = useState(spec.defaultName ?? '');
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState(0);
  const [newFolder, setNewFolder] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const items = fs.useDir(dir);
  const exts = spec.filters?.[filter]?.exts ?? [];

  useEffect(() => {
    if (spec.mode === 'save')
      requestAnimationFrame(() => {
        const el = nameRef.current;
        if (!el) return;
        el.focus();
        const dot = el.value.lastIndexOf('.');
        el.setSelectionRange(0, dot > 0 ? dot : el.value.length);
      });
  }, [spec.mode]);

  const list = useMemo(
    () =>
      items
        .filter((n) => !n.name.startsWith('.'))
        .filter((n) => n.kind === 'dir' || !exts.length || exts.includes(fs.extOf(n.name)))
        .sort((a, b) => (a.kind !== b.kind ? (a.kind === 'dir' ? -1 : 1) : a.name.localeCompare(b.name, undefined, { numeric: true }))),
    [items, exts],
  );

  // Breadcrumb from the filesystem root, starting at home when inside it.
  const crumbs: { id: string; name: string }[] = [];
  for (let n = fs.getNode(dir); n; n = fs.getNode(n.parentId)) {
    crumbs.unshift({ id: n.id, name: n.id === home.id ? 'Home' : n.name || '/' });
    if (n.id === home.id) break;
  }

  const places = [
    { id: home.id, name: 'Home', icon: 'home' },
    ...(['Desktop', 'Documents', 'Downloads', 'Music', 'Pictures', 'Videos'] as const)
      .map((n) => ({ node: xdgDir(n), name: n }))
      .filter((p) => p.node)
      .map((p) => ({ id: p.node!.id, name: p.name, icon: p.name.toLowerCase() })),
    { id: fs.ROOT_ID, name: 'Computer', icon: 'drive' },
  ];

  const accept = async () => {
    if (spec.mode === 'open') {
      const n = fs.getNode(sel);
      if (!n) return;
      if (n.kind === 'dir') return setDir(n.id);
      spec.resolve({ dirId: n.parentId!, name: n.name, nodeId: n.id });
      return;
    }
    let nm = name.trim();
    if (!nm) return;
    const err = fs.validateName(nm);
    if (err) return void alertDialog('Invalid file name', err);
    if (exts.length && !fs.extOf(nm) && exts[0] !== '*') nm += '.' + exts[0];
    const existing = fs.findChild(dir, nm);
    if (existing?.kind === 'dir') return setDir(existing.id);
    if (existing) {
      const r = await showDialog({
        title: `Replace “${nm}”?`,
        message: 'A file with the same name already exists. Replacing it will overwrite its content.',
        buttons: [
          { id: 'cancel', label: 'Cancel' },
          { id: 'replace', label: 'Replace', style: 'destructive' },
        ],
      });
      if (r.id !== 'replace') return;
    }
    spec.resolve({ dirId: dir, name: nm, nodeId: existing?.id });
  };

  return (
    <div className="gn-dialog-bg" onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === 'Escape' && spec.resolve(null)}>
      <div className="gn-chooser">
        <div className="gn-chooser-hb">
          <button className="gn-btn" onClick={() => spec.resolve(null)}>
            Cancel
          </button>
          <b>{spec.title ?? (spec.mode === 'open' ? 'Open File' : 'Save File')}</b>
          <button className="gn-btn suggested" disabled={spec.mode === 'open' ? !sel : !name.trim()} onClick={() => void accept()}>
            {spec.mode === 'open' ? 'Open' : 'Save'}
          </button>
        </div>
        <div className="gn-chooser-main">
          <div className="gn-chooser-side">
            {places.map((p) => (
              <button key={p.id} className={dir === p.id ? 'on' : ''} onClick={() => setDir(p.id)}>
                <Sym name={p.icon} />
                {p.name}
              </button>
            ))}
          </div>
          <div className="gn-chooser-pane">
            {spec.mode === 'save' && (
              <div className="gn-chooser-name">
                <label>Name</label>
                <input ref={nameRef} className="gn-entry" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void accept()} spellCheck={false} />
              </div>
            )}
            <div className="gn-chooser-path">
              <div className="gn-pathbar small">
                {crumbs.map((c, i) => (
                  <button key={c.id} className={i === crumbs.length - 1 ? 'cur' : ''} onClick={() => setDir(c.id)}>
                    {c.id === home.id && <Sym name="home" size={14} />}
                    {c.name}
                  </button>
                ))}
              </div>
              {spec.mode === 'save' && (
                <button className="gn-flat-btn" title="Create Folder" onClick={() => setNewFolder('Untitled Folder')}>
                  <Sym name="folder-new" />
                </button>
              )}
            </div>
            {newFolder !== null && (
              <form
                className="gn-chooser-newfolder"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(() => fs.mkdir(dir, newFolder.trim())).then((n) => {
                    if (n) setDir(n.id);
                    setNewFolder(null);
                  });
                }}
              >
                <input className="gn-entry" autoFocus value={newFolder} onChange={(e) => setNewFolder(e.target.value)} onBlur={() => setNewFolder(null)} />
                <button className="gn-btn suggested" type="submit" onPointerDown={(e) => e.preventDefault()}>
                  Create
                </button>
              </form>
            )}
            <div className="gn-chooser-list">
              <div className="gn-chooser-row head">
                <span>Name</span>
                <span>Size</span>
                <span>Modified</span>
              </div>
              {list.map((n) => (
                <div
                  key={n.id}
                  className={`gn-chooser-row ${sel === n.id ? 'sel' : ''}`}
                  onClick={() => {
                    setSel(n.id);
                    if (spec.mode === 'save' && n.kind === 'file') setName(n.name);
                  }}
                  onDoubleClick={() => {
                    if (n.kind === 'dir') {
                      setDir(n.id);
                      setSel(null);
                    } else if (spec.mode === 'open') spec.resolve({ dirId: n.parentId!, name: n.name, nodeId: n.id });
                    else void accept();
                  }}
                >
                  <span className="name">
                    <NodeIcon node={n} size={20} thumbs={false} />
                    {n.name}
                  </span>
                  <span>{n.kind === 'dir' ? `${fs.listDir(n.id).length} items` : fmtSize(fs.sizeOf(n))}</span>
                  <span>{fmtDate(n.modified)}</span>
                </div>
              ))}
              {!list.length && <div className="gn-chooser-empty">Folder is Empty</div>}
            </div>
            {spec.filters && spec.filters.length > 0 && (
              <div className="gn-chooser-foot">
                <select className="gn-dropdown" value={filter} onChange={(e) => setFilter(Number(e.target.value))}>
                  {spec.filters.map((f, i) => (
                    <option key={i} value={i}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
