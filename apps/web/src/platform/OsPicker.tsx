import { useEffect, useState } from 'react';
import { api, type EnvInfo, type User } from './api';
import { Logo } from './Logo';
import { OS_LIST, type OsEntry } from './osRegistry';
import { immersiveEnabled, immersiveSupport, setImmersiveEnabled } from './immersive';

const fmtBytes = (b: number) =>
  b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`;

const relTime = (t: number) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'vừa xong';
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  return `${Math.floor(s / 86400)} ngày trước`;
};

function Preview({ os }: { os: OsEntry }) {
  return <div className={`pf-preview pf-preview-${os.id}`} aria-hidden>
    {os.id === 'win11' && (
      <>
        <div className="pv-win" />
        <div className="pv-taskbar">
          <i /><i /><i /><i /><i />
        </div>
      </>
    )}
    {os.id !== 'win11' && (
      <>
        <div className="pv-win pv-win-gnome" />
        <div className="pv-topbar" />
        <div className="pv-dock"><i /><i /><i /><i /></div>
      </>
    )}
  </div>;
}

export default function OsPicker({
  user,
  onPick,
  onLogout,
}: {
  user: User;
  onPick: (osId: string) => void;
  onLogout: () => void;
}) {
  const [envs, setEnvs] = useState<EnvInfo[]>([]);
  const [confirmReset, setConfirmReset] = useState<EnvInfo | null>(null);
  const [immersive, setImmersive] = useState(immersiveEnabled);

  const load = () => api.get<{ envs: EnvInfo[] }>('/envs').then((r) => setEnvs(r.envs)).catch(() => {});
  useEffect(() => void load(), []);

  return (
    <div className="pf-picker">
      <header className="pf-header">
        <Logo small />
        <div className="pf-user">
          <div className="pf-avatar">{user.displayName.slice(0, 1).toUpperCase()}</div>
          <div>
            <div className="pf-user-name">{user.displayName}</div>
            <div className="pf-muted">@{user.username}</div>
          </div>
          {immersiveSupport.fullscreen && (
            <button
              className={`pf-toggle ${immersive ? 'on' : ''}`}
              role="switch"
              aria-checked={immersive}
              title={
                immersiveSupport.keyboardLock
                  ? 'Mở OS ở chế độ toàn màn hình và giữ các phím tắt (Esc, Ctrl+W, F11…) cho OS. Giữ Esc khoảng 2 giây để thoát toàn màn hình.'
                  : 'Mở OS ở chế độ toàn màn hình và chặn phần lớn phím tắt của trình duyệt. Trình duyệt này không hỗ trợ khoá bàn phím, nên Esc vẫn thoát toàn màn hình.'
              }
              onClick={() => {
                setImmersiveEnabled(!immersive);
                setImmersive(!immersive);
              }}
            >
              <i />
              Toàn màn hình
            </button>
          )}
          <button className="pf-btn pf-btn-ghost" onClick={onLogout}>
            Đăng xuất
          </button>
        </div>
      </header>
      <main>
        <h1>Chọn hệ điều hành</h1>
        <p className="pf-muted">Mỗi hệ điều hành có ổ đĩa, thiết lập và phiên làm việc riêng – được lưu tự động.</p>
        <div className="pf-os-grid">
          {OS_LIST.map((os) => {
            const env = envs.find((e) => e.osId === os.id);
            const available = os.status === 'available';
            return (
              <div key={os.id} className={`pf-os-card ${available ? '' : 'disabled'}`} style={{ ['--acc' as string]: os.accent }}>
                <button className="pf-os-main" disabled={!available} onClick={() => onPick(os.id)}>
                  <Preview os={os} />
                  <div className="pf-os-info">
                    <div className="pf-os-title">
                      {os.name} <span className="pf-muted">{os.version}</span>
                    </div>
                    <div className="pf-os-desc">{os.description}</div>
                  </div>
                </button>
                <div className="pf-os-foot">
                  {!available ? (
                    <span className="pf-badge">Sắp ra mắt</span>
                  ) : env?.initialized ? (
                    <>
                      <span className="pf-muted">
                        Dùng {relTime(env.lastUsed)} · {fmtBytes(env.bytesUsed)}
                      </span>
                      <button className="pf-link danger" onClick={() => setConfirmReset(env)}>
                        Đặt lại
                      </button>
                    </>
                  ) : (
                    <span className="pf-badge ok">Sẵn sàng</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
      {confirmReset && (
        <div className="pf-modal-bg" onClick={() => setConfirmReset(null)}>
          <div className="pf-card pf-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Đặt lại môi trường?</h3>
            <p>
              Toàn bộ tệp, thiết lập và phiên làm việc của{' '}
              <b>{OS_LIST.find((o) => o.id === confirmReset.osId)?.name}</b> sẽ bị xoá vĩnh viễn. Không thể hoàn tác.
            </p>
            <div className="pf-modal-actions">
              <button className="pf-btn pf-btn-ghost" onClick={() => setConfirmReset(null)}>
                Huỷ
              </button>
              <button
                className="pf-btn pf-btn-danger"
                onClick={async () => {
                  await api.del(`/envs/${confirmReset.id}`);
                  setConfirmReset(null);
                  load();
                }}
              >
                Xoá và đặt lại
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
