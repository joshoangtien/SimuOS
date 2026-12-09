import { useState } from 'react';
import * as fs from '../../../../kernel/vfs';
import { kernelConfig } from '../../../../kernel/apps';
import { FolderIcon, Glyph } from '../../icons';
import { DND_TYPE, run } from '../../fileops';
import { NavIcons } from './navIcons';

export type Loc = string; // node id, or 'home' | 'gallery' | 'thispc' | 'network'
export const VIRTUAL_LOCS = ['home', 'gallery', 'thispc', 'network'];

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
        {id === fs.ROOT_ID ? NavIcons.drive() : sp && NavIcons[sp] ? NavIcons[sp]() : FolderIcon(16)}
        <span>{node.name || 'Local Disk (C:)'}</span>
      </div>
      {open && kids.sort((a, b) => a.name.localeCompare(b.name)).map((k) => <TreeNode key={k.id} id={k.id} depth={depth + 1} current={current} onNav={onNav} />)}
    </>
  );
}

function Item({ id, current, onNav, icon, label, pin, chev }: { id: Loc; current: Loc; onNav: (l: Loc) => void; icon: React.ReactNode; label: string; pin?: boolean; chev?: React.ReactNode }) {
  return (
    <div className={`nav-item ${current === id ? 'sel' : ''}`} onClick={() => onNav(id)}>
      {chev ?? <span className="nav-chev hidden" />}
      {icon}
      <span>{label}</span>
      {pin && <Glyph name="pin" size={12} className="nav-pin" />}
    </div>
  );
}

export default function NavPane({ current, onNav, compact }: { current: Loc; onNav: (l: Loc) => void; compact?: boolean }) {
  const home = kernelConfig().homePath;
  const [pcOpen, setPcOpen] = useState(true);
  useFsRev();
  return (
    <div className="nav-pane">
      <Item id="home" current={current} onNav={onNav} icon={NavIcons.home()} label="Home" />
      {!compact && <Item id="gallery" current={current} onNav={onNav} icon={NavIcons.gallery()} label="Gallery" />}
      <div className="nav-sep" />
      {QUICK.map((q) => {
        const n = fs.resolvePath(`${home}/${q}`);
        if (!n) return null;
        return <Item key={q} id={n.id} current={current} onNav={onNav} icon={NavIcons[q.toLowerCase()]()} label={q} pin={!compact} />;
      })}
      <div className="nav-sep" />
      <Item
        id="thispc"
        current={current}
        onNav={onNav}
        icon={NavIcons.thispc()}
        label="This PC"
        chev={
          <button
            className={`nav-chev ${pcOpen ? 'open' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setPcOpen(!pcOpen);
            }}
          >
            <Glyph name="chevronRight" size={10} />
          </button>
        }
      />
      {pcOpen && <TreeNode id={fs.ROOT_ID} depth={1} current={current} onNav={onNav} />}
      {!compact && <Item id="network" current={current} onNav={onNav} icon={NavIcons.network()} label="Network" />}
    </div>
  );
}

function useFsRev() {
  return fs.useVfs((s) => s.rev);
}
