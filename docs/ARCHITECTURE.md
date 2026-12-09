# SimuOS – Kiến trúc & Lộ trình

## 1. Đánh giá khả thi

| Hạng mục | Đánh giá |
|---|---|
| Mô phỏng giao diện desktop (cửa sổ, taskbar, menu…) | **Khả thi cao.** DOM + CSS hiện đại (backdrop-filter, transform, grid) đủ để đạt độ chân thực cao ở 60fps. |
| Hệ thống tệp mô phỏng dùng chung giữa các app | **Khả thi.** Một VFS dạng cây (node id ↔ parent id) trong bộ nhớ, đồng bộ lên server theo delta. |
| Ứng dụng có chức năng thật (Notepad, Paint, Terminal, Calculator…) | **Khả thi.** Mỗi app là một module React đọc/ghi VFS qua kernel API. |
| Lưu và khôi phục môi trường | **Khả thi.** Server lưu VFS + thiết lập + phiên làm việc (cửa sổ đang mở) theo từng *môi trường* (user × OS). |
| Giới hạn | Không chạy được phần mềm thật (.exe/.deb). Phím hệ thống (Win, Alt+Tab, Ctrl+W…) bị trình duyệt/OS thật chặn → dùng phím tương đương và chế độ toàn màn hình. Không dùng tài sản bản quyền của Microsoft/Canonical: icon, hình nền được vẽ lại theo phong cách. |

## 2. Công nghệ

- **Frontend:** Vite + React 19 + TypeScript + Zustand. Mỗi hệ điều hành là một *OS module* được **lazy-load** (code-splitting) – người dùng Windows không phải tải code Ubuntu.
- **Backend:** Node.js 24 + Hono + `node:sqlite` (SQLite tích hợp sẵn, không cần biên dịch native). Có thể thay bằng PostgreSQL sau này vì tầng dữ liệu tách riêng (`db.ts`).
- **Xác thực:** mật khẩu băm bằng `scrypt`, phiên đăng nhập bằng token ngẫu nhiên trong cookie `HttpOnly; SameSite=Lax`.
- **Monorepo:** pnpm workspaces – `apps/web`, `apps/server`.

## 3. Kiến trúc tổng thể

```
┌───────────────────────────── Browser ─────────────────────────────┐
│ Platform layer: Auth screen → OS Picker → OS Runtime              │
│                                                                   │
│  ┌────────────── Kernel (dùng chung mọi OS) ───────────────┐      │
│  │ VFS store │ Window manager │ App registry │ Settings     │      │
│  │ Clipboard │ Notifications  │ Shell engine │ Sync engine  │      │
│  └──────────────────────────────────────────────────────────┘      │
│        ▲ API ổn định (hooks + actions)                            │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐               │
│  │ OS: win11    │ │ OS: ubuntu   │ │ OS: …        │  (lazy)       │
│  │ Shell + Apps │ │ Shell + Apps │ │              │               │
│  └──────────────┘ └──────────────┘ └──────────────┘               │
└─────────────────────────────┬─────────────────────────────────────┘
                              │ REST /api (cookie session)
┌─────────────────────────────▼─────────────────────────────────────┐
│ Server: auth │ environments │ nodes (VFS) │ settings  → SQLite     │
└───────────────────────────────────────────────────────────────────┘
```

### Khái niệm chính

- **Environment (môi trường):** một máy mô phỏng = (user, os_id, slot). Mỗi môi trường có cây tệp, thiết lập, phiên làm việc riêng → dữ liệu tách biệt giữa người dùng và giữa các OS. `slot` cho phép nhiều máy cùng OS trên một tài khoản trong tương lai.
- **OS module:** `{ id, seed(), apps[], Shell }`. Kernel không biết gì về giao diện; Shell của mỗi OS tự vẽ cửa sổ, taskbar/dock, menu… theo đúng phong cách của OS đó.
- **App manifest:** `{ id, name, icon, component, defaultSize, fileTypes }`. Đăng ký app mới = thêm một manifest → sẵn sàng cho kho ứng dụng sau này.

### Đồng bộ dữ liệu (local-first)

1. Mở môi trường: `GET /api/envs/:id` trả về toàn bộ node + settings + session.
2. Mọi thao tác chạy ngay trên store trong bộ nhớ (phản hồi tức thì).
3. Mỗi thay đổi sinh ra một *op* (`put` / `del`) → gom theo node id, debounce ~600 ms → `POST /api/envs/:id/sync` trong một transaction.
4. Lỗi mạng → giữ hàng đợi và thử lại; đóng tab → flush bằng `fetch(keepalive)`.

## 4. Thành phần cốt lõi

| Thành phần | Vị trí |
|---|---|
| VFS (mkdir, write, rename, move, copy, trash/restore, path resolve) | `apps/web/src/kernel/vfs.ts` |
| Window manager (z-order, focus, min/max, snap, close guards) | `apps/web/src/kernel/windows.ts` |
| Settings + session restore | `apps/web/src/kernel/settings.ts` |
| Sync engine | `apps/web/src/kernel/sync.ts` |
| Shell engine (lệnh terminal, dùng chung PowerShell/bash) | `apps/web/src/kernel/shell/` |
| Platform (đăng nhập, chọn OS, OS host, registry) | `apps/web/src/platform/` |
| Module của từng OS (`OsModule`) | `apps/web/src/os/<id>/` |
| Windows 11 | `apps/web/src/os/win11/` |
| GNOME dùng chung (shell, app, theme Yaru) – tham số hoá bằng `Flavor` | `apps/web/src/os/gnome/` |
| Ubuntu 24.04 = `gnomeModule(UBUNTU)` | `apps/web/src/os/ubuntu/` |
| Server API | `apps/server/src/` |

## 5. Lộ trình

| Giai đoạn | Nội dung |
|---|---|
| **1 – Nền tảng + Windows 11** ✅ | Auth, OS picker, kernel, đồng bộ; Win11: boot/lock, desktop, taskbar, Start, Quick Settings, Notification Center, context menu, snap; File Explorer, Notepad, Calculator, Paint, Terminal, Settings, Photos, Recycle Bin. |
| **2 – Ubuntu (GNOME)** ✅ | Top bar, Dock, Activities Overview, App grid, Nautilus, GNOME Terminal (bash), Text Editor, Settings, Calculator, Image Viewer, Firefox, System Monitor, apt giả lập. Tái sử dụng kernel + shell engine. |
| 3 – Debian, Linux Mint | Debian: thêm một `Flavor` mới cho `os/gnome` (GNOME thuần, không dock Ubuntu), Mint (Cinnamon: panel dưới + menu). |
| 4 – Mở rộng | Kho ứng dụng, nhiều máy/tài khoản, nhập/xuất (zip), snapshot & khôi phục, trợ lý AI. |

## 6. Chạy dự án

```
pnpm install
pnpm dev        # web: http://localhost:5173, api: http://localhost:8787
pnpm build && pnpm start   # production: server phục vụ luôn bản build web
```
