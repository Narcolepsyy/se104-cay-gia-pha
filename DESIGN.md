# Design System: Gia Phả Việt (Dual-Realm Imperial Lacquer & Xuan Paper Chronicle)

Canonical design system for **Hệ Thống Quản Lý Cây Gia Phả** (Nhóm 16 – SE104.R11, UIT), inspired by **The Palace Museum (`dpm.org.cn`)**, **Digital Dunhuang**, **AllHistory (`全历史`)**, and classical East Asian / Vietnamese woodblock chronicles (*Gia Phả Khắc Bản*) and silk-mounted handscrolls (*Trường Quyển – 长卷*).

## 1. Visual Theme & Atmosphere (Dual-Realm Architecture — Light Default)

Museum-grade **Dual-Realm Historical Archive** defaulting to **Light Realm** with seamless toggling (`T` shortcut or header control) between two harmonious realms:
- **Light Realm — Bạch Nhật Tuyên Chỉ** *(Sunlit Dawn Xuan Paper & Bronze-Gold, **Primary / Default Theme**)*: Unbleached Xuan rice paper (`#F3EDE0`, `#FBF8F1`) with mineral fiber grain, bronze-gold hairlines (`#9A742B`), Palace Cinnabar chop seals (`#9B1F24`), drifting bamboo leaves/petals (`AmbientInkCanvas` paper mode), and WCAG AAA contrast harmonization across all 13 screens.
- **Dark Realm — Dạ Đăng Sơn Mài** *(Obsidian Lacquer & Imperial Brass-Gold, Secondary Toggle)*: Deep obsidian lacquer (`#0E1112`, `#161310`) with warm brass-gold hairlines (`#D4B16A`), glowing amber embers (`AmbientInkCanvas` twilight mode), and cinnabar chop seals (`#B3232A`).
- **Accessibility & Print**: Elderly-friendly legibility (`Cỡ chữ lớn` toggle scaling root font `15px` → `17px`), `prefers-reduced-motion` support, and monochrome `#000000` academic `@media print` layouts for `BM3`, `BM5.1/5.2`, `BM7`, `BM8`.

## 2. Color Palette & Roles (Dual-Realm Five-Mineral Pigment System)

### Light Realm — Bạch Nhật Tuyên Chỉ (Primary / Default)
- **Xuan Rice Paper (`#F3EDE0`)**: Primary sunlit canvas with warm mineral fiber grain.
- **Archival Ivory (`#FBF8F1` / `#F5EFE2`)**: Paper index sidebar rail, masthead bar, and folio containers.
- **Input Parchment (`#FFFDF8`)**: Crisp form inputs with `rgba(166, 124, 46, 0.36)` bronze hairlines.
- **Sumi Charcoal Ink (`#1B1714` / `#4F453B` / `#76695B`)**: High-contrast serif titles, warm umber body text, and stone metadata.
- **Palace Cinnabar (`#9B1F24`, deep `#751418`)**: Carved square chop seal (*Ấn Triện*), primary CTA buttons (`.btn-solid-crimson`), active rules, and urgent anniversary badges.
- **Song Mineral Jade (`#245C52`)**: Living member indicators, Phiếu Thu (`BM8.1`), secondary kinship callouts, and RBAC tags.
- **Oxidized Bronze-Gold (`#9A742B` / `#B38A35`)**: `1px` orthogonal pedigree lines, `BrassCorner` & `HuiwenCorner` ornaments, `CloudDivider`, and silk brocade borders.

### Dark Realm — Dạ Đăng Sơn Mài (Secondary Toggle)
- **Obsidian Canvas (`#0E1112`)**: Secondary twilight backdrop with subtle celadon/cinnabar radial mist and fractal noise.
- **Lacquer Surface (`#161310` / `#1D1814`)**: Panel surfaces, sidebar rail, masthead, and elevated cards.
- **Input Inkwell (`#0D0B09`)**: Recessed form inputs with `rgba(201, 164, 92, 0.28)` brass hairlines.
- **Ivory Ink (`#FAF4E6` / `#C8BCA8` / `#918473`)**: Primary serif headings, parchment body copy, and muted archival indices.
- **Cinnabar (`#B3232A`, deep `#87161C`)**, **Celadon Jade (`#52AC9C`)**, **Imperial Brass-Gold (`#D4B16A` / `#EAD092`)**: Luminous twilight pigment counterparts.

## 3. Typography Rules

- **Noto Serif** (`.font-heritage`): Authoritative Vietnamese serif for book-cover titles (`36px`, `700`), page headers (`24px–28px`, `700`), ancestor plaque names (`14px`, `700`), and two-way kinship callouts (`30px`, `700`).
- **Be Vietnam Pro**: Crisp Vietnamese body sans-serif (`15px` base, `17px` `.text-elderly` mode) across forms, filters, and dense archival tables.
- **Monospace (`font-mono`)**: Uppercase tracked archival indices (`10px–11px`, `0.12em–0.20em`), entity IDs (`TV001`, `CGP01`), and lifespan years (`1920 — 1998`).

## 4. Component Library & Custom Iconography

- **Structural Primitives (`Primitives.tsx`)**: `PageHeader`, `HeritageCard`, `FeedbackBanner`, `HeritageSeal`, `.heritage-input`, `.heritage-label`, `.archival-table`, `.btn-solid-crimson`, `.btn-solid-jade`.
- **Classical Ornaments (`HeritageArt.tsx`)**: `BrassCorner`, `HuiwenCorner` (`回纹` meander corners), `CloudDivider` (`祥云` gilded cloud divider), and `CarvedSeal` (recessed double-border vermilion chop stamp).
- **Archival Genealogy Components (`ArchivalComponents.tsx` & `ArchivalIcons.tsx`)**: `AncestralAvatar` (with generational ring colors & lotus deceased badge), `PedigreeLegendBar`, `MarriageKnotIcon` (*Đồng Tâm Kết*), `MemorialLotusIcon` (*Hoa Sen Tưởng Niệm*), `AncestralHallIcon` (*Từ Đường*), `LongevityMedallionIcon` (*Khánh Thọ*).
- **Application Shell (`AppShell.tsx`)**: Sticky `230px` paper/lacquer index rail (`I.`–`V.`), silk-trimmed top utility bar with clan switcher, theme toggle, sound toggle, elderly font toggle, plus responsive mobile slide drawer and bottom tab bar.

## 5. Motion, Ambient Canvas & Tactile Audio System

- **CSS Keyframes (`index.css`)**:
  - `scroll-unfurl` (`.animate-unfurl`, `380ms cubic-bezier(0.22, 1, 0.36, 1)`): Panel and screen entrance unfurling.
  - `seal-stamp-in` (`.animate-seal-in`, `460ms`): Ceremonial chop-seal impression for alerts and badges.
  - `mist-drift` (`.animate-mist-drift`, `30s ease-in-out infinite alternate`): Slow atmospheric Shanshui mist drift.
  - `incense-glow` (`.animate-incense-pulse`, `2.4s ease-in-out infinite`): Urgent lunar anniversary amber glow.
  - `arch-stroke-draw` (`.animate-arch-draw`, `900ms`): Animated SVG bloodline/LCA arch stroke drawing.
- **Micro-Interactions**: `.game-cta-sheen` (metallic gold light sweep `680ms`), `.seal-press` (tactile chop-stamp press `scale(0.985)`), `.brush-link` (Palace Museum gold brush underline `240ms`).
- **60fps Ambient Particle Canvas (`AmbientInkCanvas.tsx`)**: Rising golden lantern embers & ink dust in Dark Realm (`twilight`); drifting bamboo leaves & petals in Light Realm (`paper`).
- **Web Audio Pentatonic Sound Cues (`gameAudio.ts`)**: Zero-dependency synthesized bamboo woodblock click (`playWoodClick`), D-major pentatonic guzheng hover chime (`playBloodlineChime`), and ceremonial seal-stamp drum + bronze bell (`playSealStamp`).

## 6. Layout Principles & 13-Screen Architecture

- **Desktop (`1280px–1440px`)**: `230px` sticky index rail + silk-trimmed top bar + full-bleed `.handscroll-canvas` pedigree view + quiet archival detail margin.
- **Mobile (`390px–767px`)**: Compact single-row utility header, touch-scrollable pedigree canvas, stacked forms, and fixed silk-trimmed bottom tab bar.
- **13 Canonical Screens**: `MH01` Login, `MH02` Dashboard Tree, `MH03 (BM1)` Admit Member, `MH04 (BM2)` Achievement, `MH05 (BM3)` Member Search, `MH06 (BM4)` Record Death, `MH07 (BM5)` Annual Report, `MH08 (QĐ6)` Rules & Settings, `MH09 (BM7)` Events & Lunar Anniversaries, `MH10 (BM8)` Clan Fund, `MH11 (BM9)` Kinship Lookup (LCA), `MH12 (BM10)` Multi-Tree, `MH13 (BM11)` Accounts & RBAC.
