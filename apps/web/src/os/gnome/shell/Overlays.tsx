import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { closeMenu, useUi, type MenuItem } from '../ui';
import { Sym } from '../icons';
import { dismissNotification, hideToast, useNotifications } from '../../../kernel/notifications';
import { getApp } from '../../../kernel/apps';
import { focusWindow, useWindows } from '../../../kernel/windows';

// ---------------------------------------------------------------- menus
function MenuList({ items, x, y, depth = 0, parentLeft = 0, popover }: { items: MenuItem[]; x: number; y: number; depth?: number; parentLeft?: number; popover?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y, ready: false, arrow: 0 });
  const [sub, setSub] = useState<{ idx: number; x: number; y: number } | null>(null);
  const subTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useLayoutEffect(() => {
    const r = ref.current!.getBoundingClientRect();
    let nx = popover ? x - r.width / 2 : x;
    let ny = y;
    if (nx + r.width > innerWidth - 6) nx = depth ? parentLeft - r.width + 4 : innerWidth - r.width - 6;
    nx = Math.max(6, nx);
    if (ny + r.height > innerHeight - 6) ny = Math.max(6, innerHeight - r.height - 6);
    setPos({ x: nx, y: ny, ready: true, arrow: x - nx });
  }, [x, y, depth, parentLeft, popover]);

  const activate = (it: MenuItem) => {
    if (it.disabled || it.submenu) return;
    closeMenu();
    it.onClick?.();
  };
  const hasIcons = items.some((i) => i.icon || i.checked !== undefined);

  return (
    <>
      <div
        ref={ref}
        className={`gn-menu ${popover ? 'popover' : ''}`}
        style={{ left: pos.x, top: pos.y, visibility: pos.ready ? 'visible' : 'hidden', ['--arrow' as string]: `${pos.arrow}px` }}
        onPointerDown={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
      >
        {items.map((it, i) =>
          it.separator ? (
            <div key={i} className="gn-menu-sep" />
          ) : (
            <div
              key={i}
              className={`gn-menu-item ${it.disabled ? 'disabled' : ''} ${it.danger ? 'danger' : ''} ${sub?.idx === i ? 'open' : ''}`}
              onClick={() => activate(it)}
              onPointerEnter={(e) => {
                clearTimeout(subTimer.current);
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                if (it.submenu) subTimer.current = setTimeout(() => setSub({ idx: i, x: r.right + 2, y: r.top - 6 }), 100);
                else subTimer.current = setTimeout(() => setSub(null), 180);
              }}
            >
              {hasIcons && (
                <span className="gn-menu-icon">{it.checked !== undefined ? it.checked ? <Sym name="check" size={14} weight={1.8} /> : null : it.icon}</span>
              )}
              <span className="gn-menu-label">{it.label}</span>
              {it.shortcut && <span className="gn-menu-sc">{it.shortcut}</span>}
              {it.submenu && <Sym name="chev-right" size={14} className="gn-menu-arrow" />}
            </div>
          ),
        )}
      </div>
      {sub && items[sub.idx]?.submenu && <MenuList items={items[sub.idx].submenu!} x={sub.x} y={sub.y} depth={depth + 1} parentLeft={pos.x} />}
    </>
  );
}

export function ContextMenu() {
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
  return <MenuList key={`${menu.x},${menu.y}`} items={menu.items} x={menu.x} y={menu.y} popover={menu.popover} />;
}

// ---------------------------------------------------------------- message dialogs
export function Dialogs() {
  const dialogs = useUi((s) => s.dialogs);
  const d = dialogs[dialogs.length - 1];
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!d) return;
    setValue(d.input?.value ?? '');
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el && d.input) {
        el.focus();
        const [a, b] = d.input.select ?? [0, d.input.value.length];
        el.setSelectionRange(a, b);
      }
    });
  }, [d]);

  useEffect(() => {
    if (!d) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        d.resolve(d.buttons.find((b) => b.id === 'cancel')?.id ?? d.buttons[0].id);
      } else if (e.key === 'Enter') {
        e.stopPropagation();
        e.preventDefault();
        const def = d.buttons.find((b) => b.style === 'suggested') ?? d.buttons[d.buttons.length - 1];
        d.resolve(def.id, inputRef.current?.value);
      }
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [d]);

  if (!d) return null;
  return (
    <div className="gn-dialog-bg" onPointerDown={(e) => e.stopPropagation()}>
      <div className="gn-dialog" role="dialog" aria-label={d.title}>
        <div className="gn-dialog-content">
          <h2>{d.title}</h2>
          <div className="gn-dialog-msg">{d.message}</div>
          {d.input && (
            <input ref={inputRef} className="gn-entry" value={value} placeholder={d.input.placeholder} onChange={(e) => setValue(e.target.value)} spellCheck={false} />
          )}
        </div>
        <div className="gn-dialog-actions">
          {d.buttons.map((b) => (
            <button key={b.id} className={b.style ?? ''} onClick={() => d.resolve(b.id, value)} autoFocus={!d.input && b.style === 'suggested'}>
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- notification banners
export function Banners() {
  const all = useNotifications((s) => s.items);
  const n = all.find((x) => x.toast);
  if (!n) return null;
  const app = getApp(n.appId);
  return (
    <div
      key={n.id}
      className="gn-banner"
      onClick={() => {
        hideToast(n.id);
        const w = [...useWindows.getState().windows].sort((a, b) => b.z - a.z).find((x) => x.appId === n.appId);
        if (w) focusWindow(w.id);
      }}
    >
      <span className="gn-banner-icon">{app ? app.icon(32) : <Sym name="info" size={28} />}</span>
      <div className="gn-banner-text">
        <div className="gn-banner-head">
          <b>{n.title}</b>
          <span>now</span>
        </div>
        {n.body && <div className="gn-banner-body">{n.body}</div>}
      </div>
      <button
        className="gn-banner-close"
        onClick={(e) => {
          e.stopPropagation();
          dismissNotification(n.id);
        }}
      >
        <Sym name="close" size={12} weight={1.8} />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Alt+Tab
export function Switcher() {
  const sw = useUi((s) => s.switcher);
  const windows = useWindows((s) => s.windows);
  if (!sw || !windows.length) return null;
  const list = [...windows].sort((a, b) => b.z - a.z);
  const sel = ((sw.index % list.length) + list.length) % list.length;
  return (
    <div className="gn-switcher-bg">
      <div className="gn-switcher">
        {list.map((w, i) => (
          <div key={w.id} className={`gn-switcher-item ${i === sel ? 'sel' : ''}`}>
            {getApp(w.appId)?.icon(64)}
            <span>{w.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
