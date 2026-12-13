# StudyFlow AI — Frontend

Ứng dụng Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 và shadcn/ui.

## Thiết kế giao diện

Toàn bộ màu sắc, kiểu chữ (`Be Vietnam Pro` + `Newsreader`), chế độ **Học sáng / Học đêm** và bố cục các màn hình tuân thủ:
- Quy chuẩn thiết kế: [docs/UI_DESIGN.md](../docs/UI_DESIGN.md)
- Bản mẫu HTML đã chốt: [docs/ui-final-proposal.html](../docs/ui-final-proposal.html)

## Chạy cục bộ

Chạy trong thư mục `frontend`:

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Mở `http://localhost:3000`. Biến `NEXT_PUBLIC_API_URL` trỏ về backend (mặc định `http://localhost:8000`, không kèm `/api/v1`).

## Kiểm tra & Build

```powershell
npm run lint
npx tsc --noEmit --incremental false
npm run build
npm run start
```

> Lưu ý: Tailwind CSS 4 được xử lý qua `@tailwindcss/postcss` trong `postcss.config.mjs`.

## Kiểm thử trình duyệt với dữ liệu riêng (QA Server)

1. Mở terminal tại `backend`:

```powershell
$env:PYTHONPATH='.'
.\.venv\Scripts\python.exe tests/browser_server.py
```

Server QA chạy tại `127.0.0.1:8001` với schema PostgreSQL tạm và phản hồi AI giả lập. Tài khoản mẫu: `student@example.com`, `teacher@example.com`, `admin@example.com` (mật khẩu: `Document-tests-password-1`).

2. Mở terminal tại `frontend`:

```powershell
$env:NEXT_PUBLIC_API_URL='http://localhost:8001'
$env:NEXT_DIST_DIR='.next/qa'
npm run dev -- --port 3001
```

Mở `http://localhost:3001`. Khi quay lại môi trường dev bình thường, bỏ biến `NEXT_PUBLIC_API_URL` và `NEXT_DIST_DIR`.
