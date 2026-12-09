import { useEffect, useRef, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import type { AppProps } from '../../../kernel/types';
import { closeWindow, setCloseGuard, setWindowArgs, setWindowTitle } from '../../../kernel/windows';
import { useSetting } from '../../../kernel/settings';
import { openMenu, pickFile, showDialog, alertDialog, type MenuItem } from '../ui';
import { Glyph } from '../icons';
import { specialDir } from '../fileops';
import './apps.css';

const TEXT_FILTERS = [
  { label: 'Text Documents (*.txt)', exts: ['txt'] },
  { label: 'All files (*.*)', exts: [] },
];

export default function Notepad({ win, args }: AppProps) {
  const [nodeId, setNodeId] = useState<string | undefined>(args.nodeId);
  const node = fs.useNode(nodeId);
  const [text, setText] = useState<string>(() => (args.draft as string) ?? fs.getNode(args.nodeId)?.content ?? '');
  const [saved, setSaved] = useState<string>(() => fs.getNode(args.nodeId)?.content ?? '');
  const [wrap, setWrap] = useSetting('notepad.wrap', true);
  const [statusBar, setStatusBar] = useSetting('notepad.status', true);
  const [zoom, setZoom] = useState(100);
  const [cursor, setCursor] = useState({ ln: 1, col: 1 });
  const [find, setFind] = useState<{ q: string; r: string; replace: boolean } | null>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const dirty = text !== saved;
  const name = node?.name ?? 'Untitled';
  const stateRef = useRef({ dirty, text, nodeId });
  stateRef.current = { dirty, text, nodeId };

  useEffect(() => {
    setWindowTitle(win.id, `${dirty ? '*' : ''}${name} - Notepad`);
  }, [dirty, name, win.id]);

  // Pick up external changes (e.g. from Terminal) when there are no local edits.
  useEffect(() => {
    if (node && node.content !== saved && !dirty) {
      setText(node.content ?? '');
      setSaved(node.content ?? '');
    }
    // eslint-disable-next-line
  }, [node?.content]);

  // Keep an unsaved draft in the session so it survives reloads.
  useEffect(() => {
    const t = setTimeout(() => setWindowArgs(win.id, { nodeId, draft: dirty ? text : undefined }), 800);
    return () => clearTimeout(t);
  }, [text, dirty, nodeId, win.id]);

  const saveAs = async (): Promise<boolean> => {
    const r = await pickFile({
      mode: 'save',
      defaultName: node?.name ?? '*.txt'.replace('*', 'Untitled'),
      filters: TEXT_FILTERS,
      startDir: node?.parentId ?? specialDir('Documents')?.id,
    });
    if (!r) return false;
    try {
      const n = r.nodeId ? fs.writeFile(r.nodeId, text) : fs.createFile(r.dirId, r.name, text);
      setNodeId(n.id);
      setSaved(text);
      return true;
    } catch (e) {
      await alertDialog('Notepad', (e as Error).message);
      return false;
    }
  };

  const save = async (): Promise<boolean> => {
    if (!nodeId || !fs.getNode(nodeId) || fs.isInTrash(nodeId)) return saveAs();
    fs.writeFile(nodeId, text);
    setSaved(text);
    return true;
  };

  const confirmDiscard = async (): Promise<boolean> => {
    if (!stateRef.current.dirty) return true;
    const r = await showDialog({
      title: 'Notepad',
      message: `Do you want to save changes to ${node?.name ?? 'Untitled'}?`,
      buttons: [
        { id: 'save', label: 'Save', primary: true },
        { id: 'nosave', label: "Don't save" },
        { id: 'cancel', label: 'Cancel' },
      ],
    });
    if (r === 'cancel') return false;
    if (r === 'save') return save();
    return true;
  };

  useEffect(() => {
    setCloseGuard(win.id, confirmDiscard);
    return () => setCloseGuard(win.id, null);
  });

  const newDoc = async () => {
    if (!(await confirmDiscard())) return;
    setNodeId(undefined);
    setText('');
    setSaved('');
  };

  const open = async () => {
    if (!(await confirmDiscard())) return;
    const r = await pickFile({ mode: 'open', filters: TEXT_FILTERS, startDir: node?.parentId ?? undefined });
    if (!r?.nodeId) return;
    const n = fs.getNode(r.nodeId)!;
    if (n.content?.startsWith('data:')) return void alertDialog('Notepad', 'This file is not a text document.');
    setNodeId(n.id);
    setText(n.content ?? '');
    setSaved(n.content ?? '');
  };

  const insert = (s: string) => {
    const el = ta.current!;
    el.focus();
    const { selectionStart: a, selectionEnd: b } = el;
    const next = text.slice(0, a) + s + text.slice(b);
    setText(next);
    requestAnimationFrame(() => el.setSelectionRange(a + s.length, a + s.length));
  };

  const updateCursor = () => {
    const el = ta.current;
    if (!el) return;
    const before = el.value.slice(0, el.selectionStart);
    const lines = before.split('\n');
    setCursor({ ln: lines.length, col: lines[lines.length - 1].length + 1 });
  };

  const findNext = (q: string, back = false) => {
    if (!q) return;
    const el = ta.current!;
    const hay = text.toLowerCase();
    const needle = q.toLowerCase();
    let i = back ? hay.lastIndexOf(needle, el.selectionStart - 1) : hay.indexOf(needle, el.selectionEnd);
    if (i < 0) i = back ? hay.lastIndexOf(needle) : hay.indexOf(needle);
    if (i < 0) return void alertDialog('Notepad', `Cannot find "${q}"`, 'info');
    el.focus();
    el.setSelectionRange(i, i + q.length);
    updateCursor();
  };

  const replaceOne = () => {
    if (!find?.q) return;
    const el = ta.current!;
    const sel = text.slice(el.selectionStart, el.selectionEnd);
    if (sel.toLowerCase() === find.q.toLowerCase()) insert(find.r);
    findNext(find.q);
  };

  const replaceAll = () => {
    if (!find?.q) return;
    const re = new RegExp(find.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    setText(text.replace(re, find.r));
  };

  const onKey = (e: React.KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (e.ctrlKey && k === 's') (e.preventDefault(), void (e.shiftKey ? saveAs() : save()));
    else if (e.ctrlKey && k === 'o') (e.preventDefault(), void open());
    else if (e.ctrlKey && k === 'n') (e.preventDefault(), void newDoc());
    else if (e.ctrlKey && k === 'f') (e.preventDefault(), setFind({ q: find?.q ?? '', r: '', replace: false }));
    else if (e.ctrlKey && k === 'h') (e.preventDefault(), setFind({ q: find?.q ?? '', r: '', replace: true }));
    else if (e.key === 'F3') (e.preventDefault(), find && findNext(find.q, e.shiftKey));
    else if (e.key === 'F5') (e.preventDefault(), insert(new Date().toLocaleString('en-US', { hour: 'numeric', minute: '2-digit', month: 'numeric', day: 'numeric', year: 'numeric' }).replace(',', '')));
    else if (e.ctrlKey && (k === '=' || k === '+')) (e.preventDefault(), setZoom((z) => Math.min(500, z + 10)));
    else if (e.ctrlKey && k === '-') (e.preventDefault(), setZoom((z) => Math.max(10, z - 10)));
    else if (e.ctrlKey && k === '0') (e.preventDefault(), setZoom(100));
    else if (e.key === 'Tab' && e.target === ta.current) (e.preventDefault(), insert('\t'));
  };

  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: 'New', shortcut: 'Ctrl+N', onClick: () => void newDoc() },
      { label: 'Open...', shortcut: 'Ctrl+O', onClick: () => void open() },
      { label: 'Save', shortcut: 'Ctrl+S', onClick: () => void save() },
      { label: 'Save as...', shortcut: 'Ctrl+Shift+S', onClick: () => void saveAs() },
      { separator: true },
      { label: 'Exit', onClick: () => void closeWindow(win.id) },
    ],
    Edit: [
      { label: 'Undo', shortcut: 'Ctrl+Z', onClick: () => (ta.current?.focus(), document.execCommand('undo')) },
      { separator: true },
      { label: 'Cut', shortcut: 'Ctrl+X', onClick: () => (ta.current?.focus(), document.execCommand('cut')) },
      { label: 'Copy', shortcut: 'Ctrl+C', onClick: () => (ta.current?.focus(), document.execCommand('copy')) },
      {
        label: 'Paste',
        shortcut: 'Ctrl+V',
        onClick: () => void navigator.clipboard?.readText().then(insert).catch(() => {}),
      },
      { separator: true },
      { label: 'Find', shortcut: 'Ctrl+F', onClick: () => setFind({ q: '', r: '', replace: false }) },
      { label: 'Replace', shortcut: 'Ctrl+H', onClick: () => setFind({ q: '', r: '', replace: true }) },
      { separator: true },
      { label: 'Select all', shortcut: 'Ctrl+A', onClick: () => (ta.current?.focus(), ta.current?.select()) },
      { label: 'Time/Date', shortcut: 'F5', onClick: () => insert(new Date().toLocaleString('en-US')) },
    ],
    View: [
      {
        label: 'Zoom',
        submenu: [
          { label: 'Zoom in', shortcut: 'Ctrl+Plus', onClick: () => setZoom((z) => Math.min(500, z + 10)) },
          { label: 'Zoom out', shortcut: 'Ctrl+Minus', onClick: () => setZoom((z) => Math.max(10, z - 10)) },
          { label: 'Restore default zoom', shortcut: 'Ctrl+0', onClick: () => setZoom(100) },
        ],
      },
      { label: 'Status bar', checked: statusBar, onClick: () => setStatusBar(!statusBar) },
      { label: 'Word wrap', checked: wrap, onClick: () => setWrap(!wrap) },
    ],
  };

  return (
    <div className="np" onKeyDown={onKey}>
      <div className="np-menubar">
        {Object.keys(menus).map((m) => (
          <button
            key={m}
            onClick={(e) => {
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              openMenu({ clientX: r.left, clientY: r.bottom + 2 }, menus[m]);
            }}
          >
            {m}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <button title="Settings" onClick={(e) => openMenu(e, menus.View)}>
          <Glyph name="settings" size={14} />
        </button>
      </div>
      {find && (
        <div className="np-find">
          <input
            autoFocus
            placeholder="Find"
            value={find.q}
            onChange={(e) => setFind({ ...find, q: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') findNext(find.q, e.shiftKey);
              if (e.key === 'Escape') (setFind(null), ta.current?.focus());
            }}
          />
          <button className="w11-icon-btn" title="Previous" onClick={() => findNext(find.q, true)}>
            <Glyph name="chevronUp" size={12} />
          </button>
          <button className="w11-icon-btn" title="Next" onClick={() => findNext(find.q)}>
            <Glyph name="chevronDown" size={12} />
          </button>
          {find.replace && (
            <>
              <input placeholder="Replace" value={find.r} onChange={(e) => setFind({ ...find, r: e.target.value })} />
              <button className="w11-btn small" onClick={replaceOne}>
                Replace
              </button>
              <button className="w11-btn small" onClick={replaceAll}>
                Replace all
              </button>
            </>
          )}
          <button className="w11-icon-btn" onClick={() => setFind({ ...find, replace: !find.replace })} title="Toggle replace">
            <Glyph name="rename" size={12} />
          </button>
          <button className="w11-icon-btn" onClick={() => (setFind(null), ta.current?.focus())}>
            <Glyph name="close" size={10} />
          </button>
        </div>
      )}
      <textarea
        ref={ta}
        className="np-text"
        autoFocus
        spellCheck={false}
        value={text}
        wrap={wrap ? 'soft' : 'off'}
        style={{ fontSize: `${(15 * zoom) / 100}px`, whiteSpace: wrap ? 'pre-wrap' : 'pre' }}
        onChange={(e) => {
          setText(e.target.value);
          updateCursor();
        }}
        onSelect={updateCursor}
        onClick={updateCursor}
        onKeyUp={updateCursor}
        onWheel={(e) => {
          if (e.ctrlKey) setZoom((z) => Math.max(10, Math.min(500, z + (e.deltaY < 0 ? 10 : -10))));
        }}
      />
      {statusBar && (
        <div className="np-status">
          <span>
            Ln {cursor.ln}, Col {cursor.col}
          </span>
          <span>{text.length.toLocaleString()} characters</span>
          <span>{zoom}%</span>
          <span>Windows (CRLF)</span>
          <span>UTF-8</span>
        </div>
      )}
    </div>
  );
}
