import { useState, type FormEvent } from 'react';
import { api, type User } from './api';
import { Logo } from './Logo';

export default function AuthScreen({ onAuthed }: { onAuthed: (u: User) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { user } = await api.post<{ user: User }>(`/auth/${mode}`, {
        username,
        password,
        ...(mode === 'register' && displayName ? { displayName } : {}),
      });
      onAuthed(user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pf-auth">
      <div className="pf-auth-hero">
        <Logo />
        <h1>
          Máy tính của bạn,
          <br />
          ngay trên trình duyệt.
        </h1>
        <p>
          SimuOS mô phỏng trọn vẹn trải nghiệm desktop – cửa sổ, tệp tin, ứng dụng và thiết lập – được lưu lại để bạn
          tiếp tục bất cứ lúc nào.
        </p>
        <ul>
          <li>Windows 11, Ubuntu, Debian, Linux Mint</li>
          <li>Hệ thống tệp riêng cho từng hệ điều hành</li>
          <li>Tự động lưu & khôi phục phiên làm việc</li>
        </ul>
      </div>
      <form className="pf-card pf-auth-form" onSubmit={submit}>
        <h2>{mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</h2>
        <label>
          Tên đăng nhập
          <input
            autoFocus
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="vd: minhanh"
            required
          />
        </label>
        {mode === 'register' && (
          <label>
            Tên hiển thị <span className="pf-muted">(tuỳ chọn)</span>
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Minh Anh" />
          </label>
        )}
        <label>
          Mật khẩu
          <input
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={mode === 'register' ? 6 : undefined}
          />
        </label>
        {error && <div className="pf-error">{error}</div>}
        <button className="pf-btn pf-btn-primary" disabled={busy}>
          {busy ? 'Đang xử lý…' : mode === 'login' ? 'Đăng nhập' : 'Đăng ký'}
        </button>
        <div className="pf-switch">
          {mode === 'login' ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'}{' '}
          <button
            type="button"
            className="pf-link"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
          >
            {mode === 'login' ? 'Đăng ký ngay' : 'Đăng nhập'}
          </button>
        </div>
      </form>
    </div>
  );
}
