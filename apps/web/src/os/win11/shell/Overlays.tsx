import { useEffect } from 'react';
import { useUi } from '../ui';
import { Glyph } from '../icons';
import { dismissNotification, hideToast, useNotifications } from '../../../kernel/notifications';
import { getApp } from '../../../kernel/apps';
import { focusWindow, useWindows } from '../../../kernel/windows';

export function Dialogs() {
  const dialogs = useUi((s) => s.dialogs);
  const d = dialogs[dialogs.length - 1];
  useEffect(() => {
    if (!d) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        d.resolve(d.buttons.find((b) => b.id === 'cancel')?.id ?? d.buttons[d.buttons.length - 1].id);
      }
      if (e.key === 'Enter') {
        e.stopPropagation();
        d.resolve((d.buttons.find((b) => b.primary) ?? d.buttons[0]).id);
      }
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [d]);
  if (!d) return null;
  const iconName = d.icon === 'question' ? 'info' : d.icon;
  return (
    <div className="w11-dialog-bg" onPointerDown={(e) => e.stopPropagation()}>
      <div className="w11-dialog" role="dialog" aria-label={d.title}>
        <div className="w11-dialog-title">{d.title}</div>
        <div className="w11-dialog-body">
          {iconName && (
            <span className={`w11-dialog-icon ${d.icon}`}>
              <Glyph name={iconName} size={32} weight={1.1} />
            </span>
          )}
          <div className="w11-dialog-msg">{d.message}</div>
        </div>
        <div className="w11-dialog-actions">
          {d.buttons.map((b) => (
            <button key={b.id} autoFocus={b.primary} className={`w11-btn ${b.primary ? 'accent' : ''}`} onClick={() => d.resolve(b.id)}>
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Toasts() {
  const all = useNotifications((s) => s.items);
  const items = all.filter((n) => n.toast);
  if (!items.length) return null;
  return (
    <div className="w11-toasts">
      {items.slice(0, 3).map((n) => {
        const app = getApp(n.appId);
        return (
          <div
            key={n.id}
            className="w11-toast acrylic"
            onClick={() => {
              hideToast(n.id);
              const w = useWindows.getState().windows.find((x) => x.appId === n.appId);
              if (w) focusWindow(w.id);
            }}
          >
            <div className="w11-toast-head">
              <span className="w11-toast-app">
                {app ? app.icon(14) : <Glyph name="info" size={14} />} {app?.name ?? 'System'}
              </span>
              <button
                className="w11-icon-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  dismissNotification(n.id);
                }}
              >
                <Glyph name="close" size={10} />
              </button>
            </div>
            <div className="w11-toast-title">{n.title}</div>
            {n.body && <div className="w11-toast-body">{n.body}</div>}
          </div>
        );
      })}
    </div>
  );
}
