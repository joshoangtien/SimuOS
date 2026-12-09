import { useEffect, useMemo, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import type { AppProps } from '../../../kernel/types';
import { setWindowArgs, setWindowTitle } from '../../../kernel/windows';
import { Glyph, isImageName } from '../icons';
import { deleteNodes, setAsWallpaper, showProperties, specialDir } from '../fileops';
import { pickFile } from '../ui';
import './apps.css';

export default function Photos({ win, args }: AppProps) {
  const [id, setId] = useState<string | undefined>(args.nodeId ?? undefined);
  const node = fs.useNode(id);
  const siblings = fs.useDir(node?.parentId ?? specialDir('Pictures')?.id);
  const images = useMemo(
    () => siblings.filter((n) => n.kind === 'file' && isImageName(n.name)).sort((a, b) => a.name.localeCompare(b.name)),
    [siblings],
  );
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0);

  useEffect(() => {
    if (!node && images.length) setId(images[0].id);
  }, [node, images]);

  useEffect(() => {
    setWindowTitle(win.id, node ? `${node.name} - Photos` : 'Photos');
    setWindowArgs(win.id, { nodeId: id });
    setZoom(1);
    setRot(0);
  }, [node?.name, id, win.id]);

  const idx = images.findIndex((n) => n.id === id);
  const step = (d: number) => images.length && setId(images[(idx + d + images.length) % images.length].id);

  return (
    <div
      className="ph"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') step(1);
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'Delete' && id) void deleteNodes([id]);
        if (e.ctrlKey && (e.key === '=' || e.key === '+')) (e.preventDefault(), setZoom((z) => Math.min(8, z * 1.25)));
        if (e.ctrlKey && e.key === '-') (e.preventDefault(), setZoom((z) => Math.max(0.1, z / 1.25)));
        if (e.ctrlKey && e.key.toLowerCase() === 'r') (e.preventDefault(), setRot((r) => r + 90));
      }}
      onWheel={(e) => e.ctrlKey && setZoom((z) => Math.max(0.1, Math.min(8, z * (e.deltaY < 0 ? 1.1 : 0.9))))}
    >
      <div className="ph-toolbar">
        <button className="w11-icon-btn" title="Zoom in" onClick={() => setZoom((z) => Math.min(8, z * 1.25))}>
          <Glyph name="zoomIn" />
        </button>
        <button className="w11-icon-btn" title="Zoom out" onClick={() => setZoom((z) => Math.max(0.1, z / 1.25))}>
          <Glyph name="zoomOut" />
        </button>
        <span className="ph-zoom">{Math.round(zoom * 100)}%</span>
        <span className="ph-sep" />
        <button className="w11-icon-btn" title="Rotate (Ctrl+R)" onClick={() => setRot((r) => r + 90)}>
          <Glyph name="rotate" />
        </button>
        <button className="w11-icon-btn" title="Delete" disabled={!id} onClick={() => id && void deleteNodes([id])}>
          <Glyph name="delete" />
        </button>
        <button className="w11-icon-btn" title="Set as desktop background" disabled={!id} onClick={() => id && setAsWallpaper(id)}>
          <Glyph name="wallpaper" />
        </button>
        <button className="w11-icon-btn" title="File info" disabled={!id} onClick={() => id && showProperties(id)}>
          <Glyph name="info" />
        </button>
        <span style={{ flex: 1 }} />
        <button
          className="w11-btn small"
          onClick={async () => {
            const r = await pickFile({ mode: 'open', startDir: node?.parentId ?? specialDir('Pictures')?.id, filters: [{ label: 'Images', exts: ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp'] }] });
            if (r?.nodeId) setId(r.nodeId);
          }}
        >
          Open…
        </button>
      </div>
      <div className="ph-stage">
        {node?.content ? (
          <img src={node.content} alt={node.name} draggable={false} style={{ transform: `scale(${zoom}) rotate(${rot + ((node.meta.rotation as number) || 0)}deg)` }} />
        ) : (
          <div className="ph-empty">
            <Glyph name="image" size={48} />
            <p>No photo selected. Save images to your Pictures folder to see them here.</p>
          </div>
        )}
        {images.length > 1 && (
          <>
            <button className="ph-nav left" onClick={() => step(-1)}>
              <Glyph name="chevronLeft" size={16} />
            </button>
            <button className="ph-nav right" onClick={() => step(1)}>
              <Glyph name="chevronRight" size={16} />
            </button>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="ph-strip">
          {images.map((n) => (
            <button key={n.id} className={n.id === id ? 'on' : ''} onClick={() => setId(n.id)}>
              <img src={n.content ?? ''} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
