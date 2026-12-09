import { useEffect, useMemo, useRef, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import type { AppProps } from '../../../kernel/types';
import { closeWindow, openWindow, setCloseGuard, setWindowArgs, setWindowTitle } from '../../../kernel/windows';
import { useSetting } from '../../../kernel/settings';
import { HeaderEnd, HeaderStart, HeaderTitle } from '../shell/WindowFrame';
import { Sym } from '../icons';
import { K } from '../flavor';
import { alertDialog, chooseFile, openPopover, showDialog } from '../ui';
import { displayPath, homeDir, xdgDir } from '../fileops';
import './apps.css';

const FILTERS = [
  { label: 'All Files', exts: [] },
  { label: 'Text Files', exts: ['txt', 'md', 'log', 'json', 'py', 'js', 'ts', 'sh', 'css', 'html', 'csv', 'xml', 'yml', 'yaml', 'ini', 'conf'] },
];

export default function TextEditor({ win, args }: AppProps) {
  const [nodeId, setNodeId] = useState<string | undefined>(args.nodeId);
  const node = fs.useNode(nodeId);
  const [text, setText] = useState<string>(() => (args.draft as string) ?? fs.getNode(args.nodeId)?.content ?? '');
  const [saved, setSaved] = useState<string>(() => fs.getNode(args.nodeId)?.content ?? '');
  const [lineNumbers, setLineNumbers] = useSetting(K.editorLineNumbers, false);
  const [wrap, setWrap] = useSetting(K.editorWrap, true);
  const [fontSize, setFontSize] = useSetting(K.editorFontSize, 15);
  const [cursor, setCursor] = useState({ ln: 1, col: 1 });
  const [find, setFind] = useState<{ q: string; r: string; replace: boolean } | null>(null);
  const [flashSaved, setFlashSaved] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const findRef = useRef<HTMLInputElement>(null);
  const dirty = text !== saved;
  const name = node?.name ?? 'New Document';
  const stateRef = useRef({ dirty, text });
  stateRef.current = { dirty, text };

  useEffect(() => {
    setWindowTitle(win.id, `${dirty ? '• ' : ''}${name}`);
  }, [dirty, name, win.id]);

  useEffect(() => {
    if (node && node.content !== saved && !dirty) {
      setText(node.content ?? '');
      setSaved(node.content ?? '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node?.content]);

  useEffect(() => {
    const t = setTimeout(() => setWindowArgs(win.id, { nodeId, draft: dirty ? text : undefined }), 800);
    return () => clearTimeout(t);
  }, [text, dirty, nodeId, win.id]);

  const writeTo = (r: { dirId: string; name: string; nodeId?: string }) => {
    const n = r.nodeId ? fs.writeFile(r.nodeId, text) : fs.createFile(r.dirId, r.name, text);
    setNodeId(n.id);
    setSaved(text);
    setFlashSaved(true);
    setTimeout(() => setFlashSaved(false), 1400);
  };

  const saveAs = async (): Promise<boolean> => {
    const r = await chooseFile({
      mode: 'save',
      title: 'Save As',
      defaultName: node?.name ?? (text.split('\n')[0].trim().slice(0, 40).replace(/[\\/:*?"<>|]/g, '') || 'Untitled Document') + (node ? '' : '.txt'),
      startDir: node?.parentId ?? xdgDir('Documents')?.id,
    });
    if (!r) return false;
    try {
      writeTo(r);
      return true;
    } catch (e) {
      await alertDialog('Could not save the document', (e as Error).message);
      return false;
    }
  };

  const save = async (): Promise<boolean> => {
    if (!nodeId || !fs.getNode(nodeId) || fs.isInTrash(nodeId)) return saveAs();
    try {
      writeTo({ dirId: '', name: '', nodeId });
      return true;
    } catch (e) {
      await alertDialog('Could not save the document', (e as Error).message);
      return false;
    }
  };

  const confirmDiscard = async (): Promise<boolean> => {
    if (!stateRef.current.dirty) return true;
    const r = await showDialog({
      title: 'Save Changes?',
      message: `Open documents contain unsaved changes. Changes which are not saved will be permanently lost.`,
      buttons: [
        { id: 'cancel', label: 'Cancel' },
        { id: 'discard', label: 'Discard', style: 'destructive' },
        { id: 'save', label: 'Save', style: 'suggested' },
      ],
    });
    if (r.id === 'cancel') return false;
    if (r.id === 'save') return save();
    return true;
  };

  useEffect(() => {
    setCloseGuard(win.id, confirmDiscard);
    return () => setCloseGuard(win.id, null);
  });

  const open = async () => {
    const r = await chooseFile({ mode: 'open', title: 'Open File', filters: FILTERS, startDir: node?.parentId ?? xdgDir('Documents')?.id });
    if (!r?.nodeId) return;
    const n = fs.getNode(r.nodeId)!;
    if (n.content?.startsWith('data:')) return void alertDialog('Could not open file', `“${n.name}” is not a text document.`);
    // GNOME Text Editor opens into a new tab; here a new window unless the current doc is empty.
    if (nodeId || text) return void openWindow('texteditor', { nodeId: n.id });
    setNodeId(n.id);
    setText(n.content ?? '');
    setSaved(n.content ?? '');
  };

  const updateCursor = () => {
    const el = ta.current;
    if (!el) return;
    const lines = el.value.slice(0, el.selectionStart).split('\n');
    setCursor({ ln: lines.length, col: lines[lines.length - 1].length + 1 });
  };

  const findNext = (q: string, back = false) => {
    if (!q) return;
    const el = ta.current!;
    const hay = text.toLowerCase();
    const needle = q.toLowerCase();
    let i = back ? hay.lastIndexOf(needle, el.selectionStart - 1) : hay.indexOf(needle, el.selectionEnd);
    if (i < 0) i = back ? hay.lastIndexOf(needle) : hay.indexOf(needle);
    if (i < 0) return;
    el.focus();
    el.setSelectionRange(i, i + q.length);
    const lineH = fontSize * 1.5;
    el.scrollTop = Math.max(0, text.slice(0, i).split('\n').length * lineH - el.clientHeight / 2);
    updateCursor();
  };

  const matches = useMemo(() => {
    if (!find?.q) return 0;
    return text.toLowerCase().split(find.q.toLowerCase()).length - 1;
  }, [find?.q, text]);

  const replaceOne = () => {
    if (!find?.q) return;
    const el = ta.current!;
    const sel = text.slice(el.selectionStart, el.selectionEnd);
    if (sel.toLowerCase() === find.q.toLowerCase()) {
      const a = el.selectionStart;
      setText(text.slice(0, a) + find.r + text.slice(el.selectionEnd));
      requestAnimationFrame(() => {
        el.setSelectionRange(a + find.r.length, a + find.r.length);
        findNext(find.q);
      });
    } else findNext(find.q);
  };
  const replaceAll = () => {
    if (!find?.q) return;
    setText(text.replace(new RegExp(find.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), find.r));
  };

  const openFind = (replace = false) => {
    const sel = ta.current ? text.slice(ta.current.selectionStart, ta.current.selectionEnd) : '';
    setFind((f) => ({ q: sel && !sel.includes('\n') ? sel : (f?.q ?? ''), r: f?.r ?? '', replace }));
    requestAnimationFrame(() => findRef.current?.select());
  };

  const onKey = (e: React.KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (e.ctrlKey && e.shiftKey && k === 's') {
      e.preventDefault();
      void saveAs();
    } else if (e.ctrlKey && k === 's') {
      e.preventDefault();
      void save();
    } else if (e.ctrlKey && k === 'o') {
      e.preventDefault();
      void open();
    } else if (e.ctrlKey && (k === 'n' || k === 't')) {
      e.preventDefault();
      openWindow('texteditor', {}, {});
    } else if (e.ctrlKey && k === 'f') {
      e.preventDefault();
      openFind(false);
    } else if (e.ctrlKey && k === 'h') {
      e.preventDefault();
      openFind(true);
    } else if (e.ctrlKey && k === 'w') {
      e.preventDefault();
      void closeWindow(win.id);
    } else if (e.ctrlKey && (k === '+' || k === '=')) {
      e.preventDefault();
      setFontSize(Math.min(40, fontSize + 1));
    } else if (e.ctrlKey && k === '-') {
      e.preventDefault();
      setFontSize(Math.max(8, fontSize - 1));
    } else if (e.ctrlKey && k === '0') {
      e.preventDefault();
      setFontSize(15);
    } else if (e.key === 'Escape' && find) {
      setFind(null);
      ta.current?.focus();
    } else if (e.key === 'Tab' && e.target === ta.current) {
      e.preventDefault();
      const el = ta.current!;
      const a = el.selectionStart;
      setText(text.slice(0, a) + '\t' + text.slice(el.selectionEnd));
      requestAnimationFrame(() => el.setSelectionRange(a + 1, a + 1));
    }
  };

  const lineCount = text.split('\n').length;
  const menu = (el: HTMLElement) =>
    openPopover(el, [
      { label: 'New Window', shortcut: 'Shift+Ctrl+N', onClick: () => openWindow('texteditor', {}, {}) },
      { separator: true },
      { label: 'Save', shortcut: 'Ctrl+S', onClick: () => void save() },
      { label: 'Save As…', shortcut: 'Shift+Ctrl+S', onClick: () => void saveAs() },
      { separator: true },
      { label: 'Find/Replace…', shortcut: 'Ctrl+H', onClick: () => openFind(true) },
      { label: 'Show Line Numbers', checked: lineNumbers, onClick: () => setLineNumbers(!lineNumbers) },
      { label: 'Text Wrapping', checked: wrap, onClick: () => setWrap(!wrap) },
      {
        label: 'Zoom',
        submenu: [
          { label: 'Zoom In', shortcut: 'Ctrl++', onClick: () => setFontSize(Math.min(40, fontSize + 1)) },
          { label: `Reset (${Math.round((fontSize / 15) * 100)}%)`, shortcut: 'Ctrl+0', onClick: () => setFontSize(15) },
          { label: 'Zoom Out', shortcut: 'Ctrl+-', onClick: () => setFontSize(Math.max(8, fontSize - 1)) },
        ],
      },
      { separator: true },
      { label: 'Show in Files', disabled: !node, onClick: () => node && openWindow('files', { nodeId: node.id }) },
      { label: 'Discard Changes', disabled: !dirty, onClick: () => setText(saved) },
    ]);

  return (
    <div className="ted" onKeyDown={onKey}>
      <HeaderStart>
        <div className="gn-linked">
          <button className="gn-hb-btn text" onClick={() => void open()}>
            Open
          </button>
          <button
            className="gn-hb-btn"
            title="Recent Documents"
            onClick={(e) => {
              const home = homeDir().id;
              const recent = Object.values(fs.useVfs.getState().nodes)
                .filter((n) => n.kind === 'file' && !n.content?.startsWith('data:') && !fs.isInTrash(n.id) && fs.isAncestor(home, n.id) && !n.name.startsWith('.'))
                .sort((a, b) => b.modified - a.modified)
                .slice(0, 8);
              openPopover(
                e.currentTarget,
                recent.length
                  ? recent.map((n) => ({ label: `${n.name}  —  ${displayPath(n.parentId!)}`, onClick: () => (n.id === nodeId ? undefined : openWindow('texteditor', { nodeId: n.id })) }))
                  : [{ label: 'No Recent Documents', disabled: true }],
              );
            }}
          >
            <Sym name="chev-down" size={12} />
          </button>
        </div>
        <button className="gn-hb-btn" title="New Document" onClick={() => openWindow('texteditor', {}, {})}>
          <Sym name="doc-new" />
        </button>
      </HeaderStart>
      <HeaderTitle>
        <div className="gn-hb-titles">
          <b>
            {dirty && <span className="ted-dot">•</span>}
            {name}
          </b>
          <small>{node?.parentId ? displayPath(node.parentId) : 'Draft'}</small>
        </div>
      </HeaderTitle>
      <HeaderEnd>
        <button className="gn-hb-btn text" onClick={() => void save()} title="Save (Ctrl+S)">
          Save
        </button>
        <button className="gn-hb-btn" title="Main Menu" onClick={(e) => menu(e.currentTarget)}>
          <Sym name="menu" />
        </button>
      </HeaderEnd>

      {find && (
        <div className="ted-find">
          <div className="ted-find-row">
            <div className="gn-entry-wrap">
              <Sym name="search" size={14} />
              <input
                ref={findRef}
                autoFocus
                value={find.q}
                placeholder="Find"
                onChange={(e) => setFind({ ...find, q: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') findNext(find.q, e.shiftKey);
                }}
              />
              {find.q && <span className="ted-find-count">{matches ? `${matches} matches` : 'No matches'}</span>}
            </div>
            <button className="gn-flat-btn" onClick={() => findNext(find.q, true)} title="Previous">
              <Sym name="up" />
            </button>
            <button className="gn-flat-btn" onClick={() => findNext(find.q)} title="Next">
              <Sym name="down" />
            </button>
            <button className={`gn-flat-btn ${find.replace ? 'on' : ''}`} onClick={() => setFind({ ...find, replace: !find.replace })} title="Replace">
              <Sym name="edit" />
            </button>
            <button className="gn-flat-btn" onClick={() => setFind(null)} title="Close">
              <Sym name="close" size={12} />
            </button>
          </div>
          {find.replace && (
            <div className="ted-find-row">
              <div className="gn-entry-wrap">
                <Sym name="edit" size={14} />
                <input value={find.r} placeholder="Replace" onChange={(e) => setFind({ ...find, r: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && replaceOne()} />
              </div>
              <button className="gn-btn" onClick={replaceOne}>
                Replace
              </button>
              <button className="gn-btn" onClick={replaceAll}>
                Replace All
              </button>
            </div>
          )}
        </div>
      )}

      <div className="ted-body" style={{ fontSize }}>
        {lineNumbers && (
          <div className="ted-gutter" ref={gutter}>
            {Array.from({ length: lineCount }, (_, i) => (
              <div key={i} className={i + 1 === cursor.ln ? 'cur' : ''}>
                {i + 1}
              </div>
            ))}
          </div>
        )}
        <textarea
          ref={ta}
          autoFocus
          spellCheck={false}
          value={text}
          wrap={wrap ? 'soft' : 'off'}
          className={wrap ? '' : 'nowrap'}
          onChange={(e) => {
            setText(e.target.value);
            updateCursor();
          }}
          onSelect={updateCursor}
          onClick={updateCursor}
          onKeyUp={updateCursor}
          onScroll={(e) => {
            if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
          }}
        />
        <div className="ted-status">
          {flashSaved ? 'Saved' : `Ln ${cursor.ln}, Col ${cursor.col}`}
        </div>
      </div>
    </div>
  );
}
