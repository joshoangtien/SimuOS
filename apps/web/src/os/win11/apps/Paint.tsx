import { useEffect, useRef, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import type { AppProps } from '../../../kernel/types';
import { closeWindow, setCloseGuard, setWindowArgs, setWindowTitle } from '../../../kernel/windows';
import { notify } from '../../../kernel/notifications';
import { Glyph } from '../icons';
import { alertDialog, openMenu, pickFile, showDialog } from '../ui';
import { setAsWallpaper, specialDir } from '../fileops';
import './apps.css';

type Tool = 'pencil' | 'brush' | 'eraser' | 'fill' | 'picker' | 'text' | 'line' | 'rect' | 'ellipse';
const PALETTE = [
  '#000000', '#7f7f7f', '#880015', '#ed1c24', '#ff7f27', '#fff200', '#22b14c', '#00a2e8', '#3f48cc', '#a349a4',
  '#ffffff', '#c3c3c3', '#b97a57', '#ffaec9', '#ffc90e', '#efe4b0', '#b5e61d', '#99d9ea', '#7092be', '#c8bfe7',
];
const IMG_FILTERS = [
  { label: 'PNG (*.png)', exts: ['png'] },
  { label: 'All Picture Files', exts: ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp'] },
];

function hexToRgba(hex: string): [number, number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

function floodFill(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  const { width: w, height: h } = ctx.canvas;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const i0 = (y * w + x) * 4;
  const target = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]];
  const fill = hexToRgba(color);
  if (target.every((v, i) => v === fill[i])) return;
  const match = (i: number) =>
    Math.abs(d[i] - target[0]) < 24 && Math.abs(d[i + 1] - target[1]) < 24 && Math.abs(d[i + 2] - target[2]) < 24 && Math.abs(d[i + 3] - target[3]) < 24;
  const stack = [[x, y]];
  while (stack.length) {
    const [sx, sy] = stack.pop()!;
    let lx = sx;
    while (lx >= 0 && match((sy * w + lx) * 4)) lx--;
    lx++;
    let up = false;
    let down = false;
    for (let cx = lx; cx < w && match((sy * w + cx) * 4); cx++) {
      const i = (sy * w + cx) * 4;
      d[i] = fill[0];
      d[i + 1] = fill[1];
      d[i + 2] = fill[2];
      d[i + 3] = 255;
      if (sy > 0) {
        const m = match(((sy - 1) * w + cx) * 4);
        if (m && !up) stack.push([cx, sy - 1]);
        up = m;
      }
      if (sy < h - 1) {
        const m = match(((sy + 1) * w + cx) * 4);
        if (m && !down) stack.push([cx, sy + 1]);
        down = m;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

export default function Paint({ win, args }: AppProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 1000, h: 620 });
  const [tool, setTool] = useState<Tool>('brush');
  const [stroke, setStroke] = useState(4);
  const [c1, setC1] = useState('#000000');
  const [c2, setC2] = useState('#ffffff');
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [nodeId, setNodeId] = useState<string | undefined>(args.nodeId);
  const [dirty, setDirty] = useState(false);
  const [text, setText] = useState<{ x: number; y: number; value: string } | null>(null);
  const undo = useRef<ImageData[]>([]);
  const redo = useRef<ImageData[]>([]);
  const node = fs.useNode(nodeId);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const ctx = () => canvas.current!.getContext('2d', { willReadFrequently: true })!;

  const clear = (w: number, h: number) => {
    const c = canvas.current!;
    c.width = w;
    c.height = h;
    const x = ctx();
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, w, h);
  };

  const loadImage = (src: string) =>
    new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 1000;
        const h = img.naturalHeight || 620;
        setSize({ w, h });
        clear(w, h);
        ctx().drawImage(img, 0, 0, w, h);
        undo.current = [];
        redo.current = [];
        resolve();
      };
      img.onerror = () => reject(new Error('This file format is not supported.'));
      img.src = src;
    });

  useEffect(() => {
    const n = fs.getNode(args.nodeId);
    if (n?.content?.startsWith('data:')) loadImage(n.content).catch((e) => alertDialog('Paint', e.message));
    else clear(size.w, size.h);
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    setWindowTitle(win.id, `${dirty ? '*' : ''}${node?.name ?? 'Untitled'} - Paint`);
  }, [dirty, node?.name, win.id]);

  const snapshot = () => {
    undo.current.push(ctx().getImageData(0, 0, canvas.current!.width, canvas.current!.height));
    if (undo.current.length > 30) undo.current.shift();
    redo.current = [];
    setDirty(true);
  };

  const doUndo = () => {
    const img = undo.current.pop();
    if (!img) return;
    redo.current.push(ctx().getImageData(0, 0, canvas.current!.width, canvas.current!.height));
    if (img.width !== canvas.current!.width || img.height !== canvas.current!.height) {
      canvas.current!.width = img.width;
      canvas.current!.height = img.height;
      setSize({ w: img.width, h: img.height });
    }
    ctx().putImageData(img, 0, 0);
    setDirty(true);
  };
  const doRedo = () => {
    const img = redo.current.pop();
    if (!img) return;
    undo.current.push(ctx().getImageData(0, 0, canvas.current!.width, canvas.current!.height));
    ctx().putImageData(img, 0, 0);
    setDirty(true);
  };

  const saveAs = async (): Promise<boolean> => {
    const r = await pickFile({
      mode: 'save',
      defaultName: node?.name?.replace(/\.\w+$/, '.png') ?? 'Untitled.png',
      filters: IMG_FILTERS,
      startDir: node?.parentId ?? specialDir('Pictures')?.id,
    });
    if (!r) return false;
    const data = canvas.current!.toDataURL('image/png');
    try {
      const n = r.nodeId ? fs.writeFile(r.nodeId, data) : fs.createFile(r.dirId, r.name, data);
      setNodeId(n.id);
      setWindowArgs(win.id, { nodeId: n.id });
      setDirty(false);
      return true;
    } catch (e) {
      await alertDialog('Paint', (e as Error).message);
      return false;
    }
  };
  const save = async () => {
    if (!nodeId || !fs.getNode(nodeId) || fs.isInTrash(nodeId) || !/\.png$/i.test(node?.name ?? '')) return saveAs();
    fs.writeFile(nodeId, canvas.current!.toDataURL('image/png'));
    setDirty(false);
    return true;
  };

  const confirmDiscard = async () => {
    if (!dirtyRef.current) return true;
    const r = await showDialog({
      title: 'Paint',
      message: `Do you want to save changes to ${node?.name ?? 'Untitled'}?`,
      buttons: [
        { id: 'save', label: 'Save', primary: true },
        { id: 'no', label: "Don't save" },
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

  const open = async () => {
    if (!(await confirmDiscard())) return;
    const r = await pickFile({ mode: 'open', filters: [IMG_FILTERS[1]], startDir: specialDir('Pictures')?.id });
    if (!r?.nodeId) return;
    const n = fs.getNode(r.nodeId)!;
    try {
      await loadImage(n.content ?? '');
      setNodeId(n.id);
      setWindowArgs(win.id, { nodeId: n.id });
      setDirty(false);
    } catch (e) {
      void alertDialog('Paint', (e as Error).message);
    }
  };

  const newImage = async () => {
    if (!(await confirmDiscard())) return;
    setNodeId(undefined);
    setSize({ w: 1000, h: 620 });
    clear(1000, 620);
    undo.current = [];
    redo.current = [];
    setDirty(false);
  };

  // ---------------- drawing ----------------
  const pt = (e: React.PointerEvent | PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: Math.floor((e.clientX - r.left) / zoom), y: Math.floor((e.clientY - r.top) / zoom) };
  };

  const commitText = () => {
    if (!text) return;
    if (text.value.trim()) {
      snapshot();
      const x = ctx();
      x.fillStyle = c1;
      x.font = `${Math.max(12, stroke * 4)}px "Segoe UI", sans-serif`;
      x.textBaseline = 'top';
      text.value.split('\n').forEach((l, i) => x.fillText(l, text.x, text.y + i * Math.max(12, stroke * 4) * 1.25));
    }
    setText(null);
  };

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    if (text) return commitText();
    const color = e.button === 2 ? c2 : c1;
    const p0 = pt(e);
    const x = ctx();
    if (tool === 'picker') {
      const d = x.getImageData(p0.x, p0.y, 1, 1).data;
      const hex = '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
      (e.button === 2 ? setC2 : setC1)(hex);
      return;
    }
    if (tool === 'fill') {
      snapshot();
      floodFill(x, p0.x, p0.y, color);
      return;
    }
    if (tool === 'text') {
      setText({ ...p0, value: '' });
      return;
    }
    snapshot();
    const o = overlay.current!.getContext('2d')!;
    const width = tool === 'pencil' ? 1 : tool === 'eraser' ? stroke * 3 : stroke;
    x.lineCap = o.lineCap = 'round';
    x.lineJoin = o.lineJoin = 'round';
    x.lineWidth = o.lineWidth = width;
    x.strokeStyle = o.strokeStyle = tool === 'eraser' ? c2 : color;
    let last = p0;
    if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') {
      x.beginPath();
      x.moveTo(p0.x + 0.5, p0.y + 0.5);
      x.lineTo(p0.x + 0.5, p0.y + 0.5);
      x.stroke();
    }
    const onMove = (ev: PointerEvent) => {
      const p = pt(ev);
      setPos(p);
      if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') {
        x.beginPath();
        x.moveTo(last.x + 0.5, last.y + 0.5);
        x.lineTo(p.x + 0.5, p.y + 0.5);
        x.stroke();
        last = p;
      } else {
        o.clearRect(0, 0, size.w, size.h);
        o.beginPath();
        let q = p;
        if (ev.shiftKey && tool !== 'line') {
          const s = Math.max(Math.abs(p.x - p0.x), Math.abs(p.y - p0.y));
          q = { x: p0.x + Math.sign(p.x - p0.x) * s, y: p0.y + Math.sign(p.y - p0.y) * s };
        }
        if (tool === 'line') {
          o.moveTo(p0.x, p0.y);
          o.lineTo(q.x, q.y);
        } else if (tool === 'rect') o.rect(p0.x, p0.y, q.x - p0.x, q.y - p0.y);
        else o.ellipse((p0.x + q.x) / 2, (p0.y + q.y) / 2, Math.abs(q.x - p0.x) / 2, Math.abs(q.y - p0.y) / 2, 0, 0, Math.PI * 2);
        o.stroke();
        last = q;
      }
    };
    const onUp = () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      if (tool === 'line' || tool === 'rect' || tool === 'ellipse') {
        x.drawImage(overlay.current!, 0, 0);
        o.clearRect(0, 0, size.w, size.h);
      }
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
  };

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX;
    const sy = e.clientY;
    const s0 = size;
    let next = s0;
    const onMove = (ev: PointerEvent) => {
      next = { w: Math.max(16, Math.round(s0.w + (ev.clientX - sx) / zoom)), h: Math.max(16, Math.round(s0.h + (ev.clientY - sy) / zoom)) };
      setSize(next);
    };
    const onUp = () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      snapshot();
      const old = ctx().getImageData(0, 0, s0.w, s0.h);
      clear(next.w, next.h);
      ctx().putImageData(old, 0, 0);
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (text) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey && k === 'z') (e.preventDefault(), doUndo());
    else if (e.ctrlKey && k === 'y') (e.preventDefault(), doRedo());
    else if (e.ctrlKey && k === 's') (e.preventDefault(), void (e.shiftKey ? saveAs() : save()));
    else if (e.ctrlKey && k === 'o') (e.preventDefault(), void open());
    else if (e.ctrlKey && k === 'n') (e.preventDefault(), void newImage());
  };

  const T = (t: Tool, icon: string, label: string) => (
    <button className={`pt-tool ${tool === t ? 'on' : ''}`} title={label} onClick={() => setTool(t)}>
      <Glyph name={icon} size={18} />
    </button>
  );

  return (
    <div className="pt" tabIndex={-1} onKeyDown={onKey}>
      <div className="pt-menubar">
        <button
          onClick={(e) => {
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            openMenu({ clientX: r.left, clientY: r.bottom + 2 }, [
              { label: 'New', shortcut: 'Ctrl+N', icon: <Glyph name="newFile" />, onClick: () => void newImage() },
              { label: 'Open', shortcut: 'Ctrl+O', icon: <Glyph name="open" />, onClick: () => void open() },
              { label: 'Save', shortcut: 'Ctrl+S', icon: <Glyph name="check" />, onClick: () => void save() },
              { label: 'Save as', shortcut: 'Ctrl+Shift+S', onClick: () => void saveAs() },
              { separator: true },
              {
                label: 'Set as desktop background',
                icon: <Glyph name="wallpaper" />,
                onClick: async () => {
                  if (await save()) {
                    const id = nodeId ?? undefined;
                    if (id) setAsWallpaper(id);
                    else notify('paint', 'Save the image first');
                  }
                },
              },
              { separator: true },
              { label: 'Exit', onClick: () => void closeWindow(win.id) },
            ]);
          }}
        >
          File
        </button>
        <button title="Undo (Ctrl+Z)" onClick={doUndo}>
          <Glyph name="undo" size={14} />
        </button>
        <button title="Redo (Ctrl+Y)" onClick={doRedo}>
          <Glyph name="redo" size={14} />
        </button>
      </div>
      <div className="pt-ribbon">
        <div className="pt-group">
          <div className="pt-tools">
            {T('pencil', 'pencil', 'Pencil')}
            {T('fill', 'bucket', 'Fill')}
            {T('text', 'text', 'Text')}
            {T('eraser', 'eraser', 'Eraser')}
            {T('picker', 'picker', 'Color picker')}
          </div>
          <span className="pt-label">Tools</span>
        </div>
        <div className="pt-group">
          <div className="pt-tools">{T('brush', 'brush', 'Brush')}</div>
          <span className="pt-label">Brushes</span>
        </div>
        <div className="pt-group">
          <div className="pt-tools">
            {T('line', 'line', 'Line')}
            {T('rect', 'rect', 'Rectangle')}
            {T('ellipse', 'ellipse', 'Oval')}
          </div>
          <span className="pt-label">Shapes</span>
        </div>
        <div className="pt-group">
          <select className="pt-size" value={stroke} onChange={(e) => setStroke(Number(e.target.value))}>
            {[1, 2, 4, 8, 12, 20, 32].map((s) => (
              <option key={s} value={s}>
                {s}px
              </option>
            ))}
          </select>
          <span className="pt-label">Size</span>
        </div>
        <div className="pt-group">
          <div className="pt-colors">
            <div className="pt-current">
              <span className="pt-c1" style={{ background: c1 }} title="Color 1 (left click)" />
              <span className="pt-c2" style={{ background: c2 }} title="Color 2 (right click)" />
            </div>
            <div className="pt-palette">
              {PALETTE.map((c) => (
                <button
                  key={c}
                  style={{ background: c }}
                  onClick={() => setC1(c)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setC2(c);
                  }}
                />
              ))}
            </div>
            <label className="pt-custom" title="Edit colors">
              <input type="color" value={c1} onChange={(e) => setC1(e.target.value)} />
              <Glyph name="palette" size={18} />
            </label>
          </div>
          <span className="pt-label">Colors</span>
        </div>
      </div>
      <div className="pt-canvas-area">
        <div className="pt-canvas-wrap" style={{ width: size.w * zoom, height: size.h * zoom }}>
          <canvas
            ref={canvas}
            className={`pt-canvas tool-${tool}`}
            style={{ width: size.w * zoom, height: size.h * zoom }}
            onPointerDown={onDown}
            onPointerMove={(e) => setPos(pt(e))}
            onPointerLeave={() => setPos(null)}
            onContextMenu={(e) => e.preventDefault()}
          />
          <canvas ref={overlay} width={size.w} height={size.h} className="pt-overlay" style={{ width: size.w * zoom, height: size.h * zoom }} />
          {text && (
            <textarea
              className="pt-textbox"
              autoFocus
              style={{
                left: text.x * zoom,
                top: text.y * zoom,
                color: c1,
                fontSize: Math.max(12, stroke * 4) * zoom,
              }}
              value={text.value}
              onChange={(e) => setText({ ...text, value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setText(null);
                if (e.key === 'Enter' && e.ctrlKey) commitText();
              }}
              onBlur={commitText}
            />
          )}
          <div className="pt-resize" onPointerDown={startResize} />
        </div>
      </div>
      <div className="pt-status">
        <span>{pos ? `${pos.x}, ${pos.y}px` : ''}</span>
        <span>
          {size.w} × {size.h}px
        </span>
        <span style={{ flex: 1 }} />
        <button className="w11-icon-btn" onClick={() => setZoom((z) => Math.max(0.25, z / 1.25))}>
          <Glyph name="zoomOut" size={14} />
        </button>
        <span>{Math.round(zoom * 100)}%</span>
        <button className="w11-icon-btn" onClick={() => setZoom((z) => Math.min(8, z * 1.25))}>
          <Glyph name="zoomIn" size={14} />
        </button>
      </div>
    </div>
  );
}
