# Gia Phả Việt — Hệ Thống Quản Lý Cây Gia Phả (SE104.R11 · Nhóm 16 · UIT)

Frontend prototype & design system for **Hệ Thống Quản Lý Cây Gia Phả**, crafted in a **Dual-Realm Historical Archive** aesthetic (*Dạ Đăng Sơn Mài* Obsidian Lacquer ↔ *Bạch Nhật Tuyên Chỉ* Sunlit Xuan Paper).

## Features (13 Canonical Screens · MH01–MH13)

- **MH01 — Đăng nhập hệ thống**: Book-cover login with quick RBAC role demo accounts (`Tộc trưởng`, `Thư ký`, `Thủ quỹ`, `Thành viên`).
- **MH02 — Phả đồ trực quan & Tổng quan**: Interactive handscroll family tree with zoom/pan, bloodline highlighting, generational badges, and member detail drawer.
- **MH03 (BM1) — Tiếp nhận thành viên**: Member admission form with parent/spouse linking and QĐ1 validation.
- **MH04 (BM2) — Ghi nhận thành tích**: Record and track clan member achievements.
- **MH05 (BM3) — Tra cứu thành viên**: Multi-criteria search with archival table & print export.
- **MH06 (BM4) — Ghi nhận kết thúc**: Death record management with Lunar calendar conversion.
- **MH07 (BM5) — Báo cáo tổng kết năm**: Annual member growth & achievement statistics (`BM5.1` / `BM5.2`).
- **MH08 (QĐ6) — Thay đổi quy định**: Dynamic business rules configuration (hometowns, occupations, achievement types, death causes, lunar reminder window).
- **MH09 (BM7) — Lịch giỗ Âm lịch & Mừng thọ**: Lunar death anniversary reminders & longevity celebrations (`70/80/90/100` tuổi).
- **MH10 (BM8) — Quản lý Quỹ dòng họ**: Clan fund income/expense ledger (`BM8.1` / `BM8.2`) with balance analytics.
- **MH11 (BM9) — Tra cứu xưng hô huyết thống (LCA)**: Lowest Common Ancestor two-way Vietnamese kinship resolver with animated lineage arch.
- **MH12 (BM10) — Quản lý đa phả hệ**: Multi-clan / multi-branch tree switcher & creation.
- **MH13 (BM11) — Quản lý tài khoản & Phân quyền (RBAC)**: Role-based access control & account status management.

## Design System & Craft

- **Dual-Realm Theme**: Instant toggle (`T` key) between *Dạ Đăng Sơn Mài* (Dark Lacquer) and *Bạch Nhật Tuyên Chỉ* (Sunlit Xuan Paper).
- **Accessibility**: Elderly large-text mode (`15px` → `17px`), `prefers-reduced-motion`, and monochrome academic `@media print`.
- **Handcrafted Motion & Sound**: 60fps `AmbientInkCanvas`, 5 bespoke CSS keyframe animations, and zero-dependency Web Audio pentatonic sound cues (`gameAudio.ts`).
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
- **Lucide React** + Custom Archival SVG Ornaments & Icons
