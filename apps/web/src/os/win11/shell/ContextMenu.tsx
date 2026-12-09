import { useLayoutEffect, useRef, useState, useEffect } from 'react';
import { closeMenu, useUi, type MenuItem } from '../ui';
import { Glyph } from '../icons';

function MenuList({ items, x, y, quick, depth = 0, parentLeft = 0, variant }: { items: MenuItem[]; x: number; y: number; quick?: { icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }[]; depth?: number; parentLeft?: number; variant?: 'classic' }) {
  // Lists with both check marks and icons get a separate check column, like Windows 11.
  const checkCol = items.some((i) => i.checked !== undefined) && items.some((i) => i.icon);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y, ready: false });
  const [sub, setSub] = useState<{ idx: number; x: number; y: number } | null>(null);
  const subTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useLayoutEffect(() => {
    const el = ref.current!;
    const r = el.getBoundingClientRect();
    let nx = x;
    let ny = y;
    if (nx + r.width > innerWidth - 4) nx = depth ? parentLeft - r.width + 2 : innerWidth - r.width - 4;
    if (ny + r.height > innerHeight - 4) ny = Math.max(4, innerHeight - r.height - 4);
    setPos({ x: Math.max(4, nx), y: ny, ready: true });
  }, [x, y, depth, parentLeft]);

  const run = (it: MenuItem) => {
    if (it.disabled || it.submenu) return;
    closeMenu();
    it.onClick?.();
  };

  return (
    <>
    <div
      ref={ref}
      className={`w11-menu acrylic ${variant === 'classic' ? 'classic' : ''}`}
      style={{ left: pos.x, top: pos.y, visibility: pos.ready ? 'visible' : 'hidden' }}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {quick && quick.length > 0 && (
        <div className="w11-menu-quick">
          {quick.map((q, i) => (
            <button key={i} title={q.label} disabled={q.disabled} onClick={() => (closeMenu(), q.onClick())}>
              {q.icon}
            </button>
          ))}
        </div>
      )}
      {items.map((it, i) =>
        it.separator ? (
          <div key={i} className="w11-menu-sep" />
        ) : (
          <div
            key={i}
            className={`w11-menu-item ${it.disabled ? 'disabled' : ''} ${sub?.idx === i ? 'open' : ''}`}
            onClick={() => run(it)}
            onPointerEnter={(e) => {
              clearTimeout(subTimer.current);
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              if (it.submenu) subTimer.current = setTimeout(() => setSub({ idx: i, x: r.right - 2, y: r.top - 4 }), 120);
              else subTimer.current = setTimeout(() => setSub(null), 200);
            }}
          >
            {checkCol ? (
              <>
                <span className="w11-menu-check">{it.checked && <Glyph name={it.radio ? 'dot' : 'check'} size={14} />}</span>
                <span className={`w11-menu-icon ${it.accent ? 'acc' : ''}`}>{it.icon}</span>
              </>
            ) : (
              <span className={`w11-menu-icon ${it.accent ? 'acc' : ''}`}>
                {it.checked ? <Glyph name={it.radio ? 'dot' : 'check'} /> : it.icon}
              </span>
            )}
            <span className="w11-menu-label">{it.label}</span>
            {it.shortcut && <span className="w11-menu-sc">{it.shortcut}</span>}
            {it.submenu && <Glyph name="chevronRight" size={12} className="w11-menu-arrow" />}
          </div>
        ),
      )}
    </div>
      {sub && items[sub.idx]?.submenu && (
        <MenuList items={items[sub.idx].submenu!} x={sub.x} y={sub.y} depth={depth + 1} parentLeft={pos.x} variant={variant} />
      )}
    </>
  );
}

export default function ContextMenu() {
  const menu = useUi((s) => s.menu);
  useEffect(() => {
    if (!menu) return;
    const close = () => closeMenu();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeMenu();
    addEventListener('pointerdown', close);
    addEventListener('blur', close);
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('pointerdown', close);
      removeEventListener('blur', close);
      removeEventListener('keydown', onKey);
    };
  }, [menu]);
  if (!menu) return null;
  return <MenuList key={`${menu.x},${menu.y}`} items={menu.items} x={menu.x} y={menu.y} quick={menu.quick} variant={menu.variant} />;
}
