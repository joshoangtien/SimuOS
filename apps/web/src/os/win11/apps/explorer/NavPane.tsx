import { useState } from 'react';
import * as fs from '../../../../kernel/vfs';
import { kernelConfig } from '../../../../kernel/apps';
import { AppIcons, FolderIcon, Glyph, SpecialFolderIcons } from '../../icons';
import { DND_TYPE, deleteNodes, run } from '../../fileops';

export type Loc = string; // node id, or 'home' | 'thispc'

export const QUICK = ['Desktop', 'Downloads', 'Documents', 'Pictures', 'Music', 'Videos'] as const;

function TreeNode({ id, depth, current, onNav }: { id: string; depth: number; current: Loc; onNav: (l: Loc) => void }) {
  const [open, setOpen] = useState(false);
  const node = fs.useNode(id);
  const kids = fs.useDir(open ? id : undefined).filter((n) => n.kind === 'dir' && !n.meta.hidden);
  const [drop, setDrop] = useState(false);
  if (!node) return null;
  const hasKids = fs.listDir(id).some((n) => n.kind === 'dir' && !n.meta.hidden);
  const sp = node.meta.special as string | undefined;
  return (
    <>
      <div
        className={`nav-item ${current === id ? 'sel' : ''} ${drop ? 'drop' : ''}`}
        style={{ paddingLeft: 8 + depth * 14 }}
        onClick={() => onNav(id)}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes(DND_TYPE)) {
            e.preventDefault();
            setDrop(true);
          }
        }}
        onDragLeave={() => setDrop(false)}
        onDrop={async (e) => {
          e.preventDefault();
          setDrop(false);
          const ids: string[] = JSON.parse(e.dataTransfer.getData(DND_TYPE) || '[]');
          for (const x of ids) await run(() => (e.ctrlKey ? fs.copy(x, id) : fs.move(x, id)));
        }}
      >
        <button
          className={`nav-chev ${hasKids ? '' : 'hidden'} ${open ? 'open' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(!open);
          }}
        >
          <Glyph name="chevronRight" size={10} />
        </button>
        {sp && SpecialFolderIcons[sp] ? SpecialFolderIcons[sp](16) : FolderIcon(16)}
        <span>{node.name || 'Local Disk (C:)'}</span>
      </div>
      {open && kids.sort((a, b) => a.name.localeCompare(b.name)).map((k) => <TreeNode key={k.id} id={k.id} depth={depth + 1} current={current} onNav={onNav} />)}
    </>
  );
}

export default function NavPane({ current, onNav, compact }: { current: Loc; onNav: (l: Loc) => void; compact?: boolean }) {
  const home = kernelConfig().homePath;
  const trash = fs.trashDir();
  const [trashDrop, setTrashDrop] = useState(false);
  useFsRev();
  return (
    <div className="nav-pane">
      <div className={`nav-item ${current === 'home' ? 'sel' : ''}`} onClick={() => onNav('home')}>
        <span className="nav-chev hidden" />
        <Glyph name="home" size={16} />
        <span>Home</span>
      </div>
      <div className="nav-sep" />
      {QUICK.map((q) => {
        const n = fs.resolvePath(`${home}/${q}`);
        if (!n) return null;
        return (
          <div key={q} className={`nav-item ${current === n.id ? 'sel' : ''}`} onClick={() => onNav(n.id)}>
            <span className="nav-chev hidden" />
            {SpecialFolderIcons[q.toLowerCase()](16)}
            <span>{q}</span>
            {!compact && <Glyph name="pin" size={12} className="nav-pin" />}
          </div>
        );
      })}
      <div className="nav-sep" />
      <div className={`nav-item ${current === 'thispc' ? 'sel' : ''}`} onClick={() => onNav('thispc')}>
        <span className="nav-chev hidden" />
        {AppIcons.thispc(16)}
        <span>This PC</span>
      </div>
      <TreeNode id={fs.ROOT_ID} depth={1} current={current} onNav={onNav} />
      {trash && !compact && (
        <div
          className={`nav-item ${current === trash.id ? 'sel' : ''} ${trashDrop ? 'drop' : ''}`}
          onClick={() => onNav(trash.id)}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes(DND_TYPE)) {
              e.preventDefault();
              setTrashDrop(true);
            }
          }}
          onDragLeave={() => setTrashDrop(false)}
          onDrop={(e) => {
            e.preventDefault();
            setTrashDrop(false);
            void deleteNodes(JSON.parse(e.dataTransfer.getData(DND_TYPE) || '[]'));
          }}
        >
          <span className="nav-chev hidden" />
          {fs.listDir(trash.id).length ? AppIcons.recycleFull(16) : AppIcons.recycle(16)}
          <span>Recycle Bin</span>
        </div>
      )}
    </div>
  );
}

function useFsRev() {
  return fs.useVfs((s) => s.rev);
}
