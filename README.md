# Gia Phả Việt — Hệ Thống Quản Lý Cây Gia Phả (SE104.R11 · Nhóm 16 · UIT)

Frontend prototype & design system for **Hệ Thống Quản Lý Cây Gia Phả**, styled as a quiet paper archive with a light and a dark theme.

## Features (13 Canonical Screens · MH01–MH13)

- **MH01 — Đăng nhập hệ thống**: Empty login form with a labelled list of sample accounts; expired sessions are explained.
- **MH02 — Phả đồ trực quan & Tổng quan**: Interactive handscroll family tree with zoom/pan, bloodline highlighting, a members-per-generation chart, a name-only view of the whole tree, and a member profile drawer (activity timeline, relatives, fund totals, edit, print).
- **MH03 (BM1) — Tiếp nhận thành viên**: Member admission form with parent/spouse linking and QĐ1 validation.
- **MH04 (BM2) — Ghi nhận thành tích**: Record and track clan member achievements; each record can be rewarded once.
- **MH05 (BM3) — Tra cứu thành viên**: Multi-criteria search with print and CSV export; each row opens the profile or the edit form and returns to the same search.
- **MH06 (BM4) — Ghi nhận kết thúc**: Create, edit and delete death records; the lunar anniversary event follows the record, and upcoming events hosted by the deceased move to the new host.
- **MH07 (BM5) — Báo cáo tổng kết năm**: Annual member growth & achievement statistics (`BM5.1` / `BM5.2`) with charts, print and CSV.
- **MH08 (QĐ6) — Thay đổi quy định**: Catalogs and parameters (reminder window, condolence amount, tree limit, minimum ages) with effective dates.
- **MH09 (BM7) — Lịch giỗ Âm lịch & Mừng thọ**: Lunar death anniversary reminders & longevity celebrations (milestones come from the catalog).
- **MH10 (BM8) — Quản lý Quỹ dòng họ**: Clan fund income/expense ledger (`BM8.1` / `BM8.2`): create, edit, print and delete vouchers; view the ledger by month, quarter, year or custom dates with opening balance, totals, closing balance and charts, on screen, in print and in CSV.
- **MH11 (BM9) — Tra cứu xưng hô huyết thống (LCA)**: Lowest Common Ancestor two-way Vietnamese kinship resolver, showing the path through the common ancestor.
- **MH12 (BM10) — Quản lý đa phả hệ**: Multi-clan / multi-branch tree switcher & creation; only empty trees can be deleted.
- **MH13 (BM11) — Quản lý tài khoản & Phân quyền (RBAC)**: Role-based access control; create, edit, lock and delete accounts.

## Design System & Craft

- **Themes**: Light (default) and dark, switched by `Alt+T` or the header button.
- **Font**: Be Vietnam Pro, bundled in the app, so it looks the same without internet.
- **Accessibility**: Large-text mode (16 px to 18 px root, nothing below 12 px), focus kept inside open dialogs, and `prefers-reduced-motion`.
- **Shortcuts**: `Alt+1`…`Alt+0`, `Alt+Q`, `Alt+K` open the 12 screens, `Ctrl+S` saves, `/` goes to the search box, `F1` lists them all.
- **Unsaved data**: Leaving a form or closing a dialog with typed data asks first.
- **Print**: Black-on-white A4; title, tree name, period and column headings repeat on every page.
- **URLs**: Each screen has its own address (`/pha-do`, `/tiep-nhan`, …), so reload, Back and Forward work. The web server must fall back to `index.html` (see `nginx.conf`).
- **Dates**: Always shown and typed as `dd/mm/yyyy`, whatever the browser language. Digits only (`05012025`), `5/1/2025`, `5-1-2025`, `5.1.2025` and pasted `2025-01-05` are accepted.
- **Design Specification**: See [`DESIGN.md`](./DESIGN.md).
- **Bugs found and how they were fixed**: See [`docs/LOI_DA_GAP.md`](./docs/LOI_DA_GAP.md).

## Getting Started

Start the backend first. Copy `backend/.env.example` to `backend/.env`, then run:

```bash
cd backend
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

In another terminal, start the frontend:

```bash
npm install
npm run dev
```

The frontend proxies `/api` to the backend on port 4000. Demo accounts are listed in [backend/README.md](./backend/README.md). Member admission, tree graph, deaths, achievements, annual reports, settings, and fund vouchers use the backend API.

Build for production:

```bash
npm run build
```

## Tech Stack

- **React 19** + **TypeScript 5.8** + **Vite 6**
- **Tailwind CSS v4**
- **Lucide React** + custom SVG ornaments and icons
