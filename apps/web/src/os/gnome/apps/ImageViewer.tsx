import { useEffect, useMemo, useRef, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import type { AppProps } from '../../../kernel/types';
import { openWindow, setWindowArgs, setWindowTitle } from '../../../kernel/windows';
import { HeaderEnd, HeaderStart, HeaderTitle } from '../shell/WindowFrame';
import { Sym, isImageName } from '../icons';
import { chooseFile, openPopover } from '../ui';
import { fmtSize, setAsBackground, showProperties, trashNodes, xdgDir } from '../fileops';
import './apps.css';

export default function ImageViewer({ win, args }: AppProps) {
  const [id, setId] = useState<string | undefined>(args.nodeId);
  const node = fs.useNode(id);
  const siblings = fs.useDir(node?.parentId ?? undefined);
  const images = useMemo(() => siblings.filter((n) => n.kind === 'file' && isImageName(n.name)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })), [siblings]);
  const idx = images.findIndex((n) => n.id === id);
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [rot, setRot] = useState(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [chrome, setChrome] = useState(true);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    setWindowTitle(win.id, node?.name ?? 'Image Viewer');
    setWindowArgs(win.id, { nodeId: id });
    setZoom('fit');
    setRot(0);
  }, [id, node?.name, win.id]);

  // Follow the image when it is deleted: jump to a neighbour.
  useEffect(() => {
    if (id && !node && images.length) setId(images[Math.min(Math.max(0, idx), images.length - 1)]?.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node]);

  const step = (d: number) => images.length && setId(images[(idx + d + images.length) % images.length].id);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'PageDown') step(1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') step(-1);
    else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(8, (z === 'fit' ? 1 : z) * 1.25));
    else if (e.key === '-') setZoom((z) => Math.max(0.1, (z === 'fit' ? 1 : z) / 1.25));
    else if (e.key === '0' || e.key === 'f') setZoom('fit');
    else if (e.key === '1') setZoom(1);
    else if (e.key.toLowerCase() === 'r') setRot((r) => r + (e.shiftKey ? -90 : 90));
    else if (e.key === 'Delete' && node) void trashNodes([node.id]);
  };

  const open = async () => {
    const r = await chooseFile({ mode: 'open', title: 'Open Image', filters: [{ label: 'Images', exts: ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp'] }], startDir: node?.parentId ?? xdgDir('Pictures')?.id });
    if (r?.nodeId) setId(r.nodeId);
  };

  return (
    <div
      className={`loupe ${chrome ? '' : 'hide-chrome'}`}
      tabIndex={0}
      onKeyDown={onKey}
      onPointerMove={() => {
        setChrome(true);
        clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(() => setChrome(false), 2500);
      }}
      onWheel={(e) => {
        if (!e.ctrlKey && Math.abs(e.deltaX) < Math.abs(e.deltaY) && zoom === 'fit') return;
        setZoom((z) => Math.min(8, Math.max(0.1, (z === 'fit' ? 1 : z) * (e.deltaY < 0 ? 1.1 : 1 / 1.1))));
      }}
    >
      <HeaderStart>
        <button className="gn-hb-btn text" onClick={() => void open()}>
          Open…
        </button>
      </HeaderStart>
      <HeaderTitle>
        <div className="gn-hb-titles">
          <b>{node?.name ?? 'Image Viewer'}</b>
          {node && images.length > 1 && (
            <small>
              {idx + 1} / {images.length}
            </small>
          )}
        </div>
      </HeaderTitle>
      <HeaderEnd>
        <button className="gn-hb-btn" title="Rotate" disabled={!node} onClick={() => setRot((r) => r - 90)}>
          <Sym name="rotate" />
        </button>
        <button
          className="gn-hb-btn"
          title="Main Menu"
          onClick={(e) =>
            openPopover(e.currentTarget, [
              { label: 'Open With Files', disabled: !node, onClick: () => node && openWindow('files', { nodeId: node.id }) },
              { label: 'Set as Background', disabled: !node, onClick: () => node && setAsBackground(node.id) },
              { label: 'Copy', disabled: !node, onClick: () => void navigator.clipboard?.writeText(node?.name ?? '') },
              { separator: true },
              { label: 'Move to Trash', shortcut: 'Delete', disabled: !node, onClick: () => node && void trashNodes([node.id]) },
              { label: 'Properties', disabled: !node, onClick: () => node && showProperties(node.id) },
            ])
          }
        >
          <Sym name="menu" />
        </button>
      </HeaderEnd>

      {node?.content ? (
        <div className="loupe-stage" onDoubleClick={() => setZoom((z) => (z === 'fit' ? 1 : 'fit'))}>
          <img
            src={node.content}
            alt={node.name}
            draggable={false}
            onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            className={zoom === 'fit' ? 'fit' : ''}
            style={{ transform: `rotate(${rot}deg)${zoom === 'fit' ? '' : ` scale(${zoom})`}` }}
          />
        </div>
      ) : (
        <div className="loupe-empty">
          <Sym name="pictures" size={96} weight={0.9} />
          <b>View Images</b>
          <span>Drag and drop images here</span>
          <button className="gn-btn suggested pill" onClick={() => void open()}>
            Open Files…
          </button>
        </div>
      )}

      {node && images.length > 1 && (
        <>
          <button className="loupe-nav prev" onClick={() => step(-1)}>
            <Sym name="back" size={18} />
          </button>
          <button className="loupe-nav next" onClick={() => step(1)}>
            <Sym name="forward" size={18} />
          </button>
        </>
      )}
      {node && (
        <div className="loupe-zoom">
          <button onClick={() => setZoom((z) => Math.max(0.1, (z === 'fit' ? 1 : z) / 1.25))}>
            <Sym name="zoom-out" />
          </button>
          <span>{zoom === 'fit' ? 'Best Fit' : `${Math.round(zoom * 100)} %`}</span>
          <button onClick={() => setZoom((z) => Math.min(8, (z === 'fit' ? 1 : z) * 1.25))}>
            <Sym name="zoom-in" />
          </button>
          <span className="loupe-meta">
            {size.w ? `${size.w} × ${size.h}` : ''} · {fmtSize(fs.sizeOf(node))}
          </span>
        </div>
      )}
    </div>
  );
}
