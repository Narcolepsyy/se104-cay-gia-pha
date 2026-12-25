# Design System: Gia Phả Việt

Visual system of **Hệ Thống Quản Lý Cây Gia Phả** (Nhóm 16, SE104.R11, UIT). The look is a quiet paper archive: neutral paper surfaces, one cool indigo for everything the user can act on, thin gold ornament, and a red seal as the logo.

Values live in [`src/index.css`](./src/index.css). Pages use token classes (`text-strong`, `bg-panel`, `border-line`…); no page contains a hex colour.

## 1. Themes

Light is the default. `Alt+T` or the header button switches to dark. Both themes use the same token names and the same roles, so a component is written once.

## 2. Colour roles

| Token | Role | Light | Dark |
| :--- | :--- | :--- | :--- |
| `strong` | Headings, names, amounts | `#1b1714` | `#f6f1e6` |
| `normal` | Body and table text | `#463c32` | `#d3cabb` |
| `muted` | Hints, units, secondary data | `#665a4c` | `#aa9f8d` |
| `action` | Links, active menu and tabs, focus ring | `#234b80` | `#9fc0f2` |
| `success`, `warning`, `danger` | State text, always with words | `#1f5a50`, `#7d4f0c`, `#9b1f24` | `#7bd4c2`, `#ebc476`, `#f59da1` |
| `action-fill`, `danger-fill` | Filled buttons, with `on-fill` text | `#274f86`, `#9b1f24` | `#2d5796`, `#a3262c` |
| `page`, `panel`, `raised`, `well`, `field` | Background, card, card header, inset, input | neutral paper | neutral black |
| `line`, `line-strong` | Dividers, control borders (at least 3:1) | `#d6cdba`, `#95886f` | `#3b372f`, `#7d7463` |
| `gold` | Ornament and pedigree lines only | `#a67c2e` | `#c9a45c` |

- Indigo is the only action and selection colour. Green is only for a good state (saved, living, paid), always with words.
- Red is for the seal logo, deleting (or restoring over data) and errors. Never for headings, dates or numbers.
- All text is at least 4.5:1 on its background. Text over a picture sits on an opaque panel.

## 3. Typography

- One family, **Be Vietnam Pro**, on screen and on paper. Eight subset files (400–700, Latin and Vietnamese) are bundled in `src/assets/fonts`, so no internet is needed. `them-so-deu-cot.py` in the same folder is the script that added equal-width digits (`tnum`) to them; tables and amounts use it.
- Table, form and button text is 14 px or more; nothing is below 12 px at the default zoom of the pedigree. "Chữ lớn" scales the root from 16 px to 18 px and everything follows.
- Headings use sentence case. No all-caps labels except menu groups and printed titles.

## 4. Shared components (`src/components/ui`)

| File | Contents |
| :--- | :--- |
| `actions.tsx` | One component per common action: `SaveButton`, `AddButton`, `EditButton`, `CancelButton`, `CloseButton`, `PrintButton`, `ExportCsvButton`, `ResetFilterButton`, `RetryButton`, and `FormActions` |
| `Dialog.tsx` | `ModalDialog`, `ConfirmDialog`, `DeleteButton` |
| `Field.tsx` | `HeritageForm`, `Field`, `MoneyField` |
| `Primitives.tsx` | `PageHeader`, `HeritageCard`, `FieldGroup`, `FeedbackBanner`, `StatusBadge`, `SegmentedControl` |
| `Charts.tsx` | `ColumnChart`, `BarChart` |
| `PeriodPicker.tsx`, `DateInput.tsx`, `PrintSheet.tsx` | Period filter, date entry, printed sheet |

Do not write a page-level button for an action that already has a component: text, icon, colour and size come from `actions.tsx`.

**Order and place**

- Page header, right side: links to other screens, then Xuất CSV, In, and the main button last.
- Form: `* bắt buộc nhập` on the left; Hủy then Lưu at the bottom right. The button always reads "Lưu"; the card title says what is saved.
- Dialog: "Đóng" with an X at the top right, Hủy or Đóng at the bottom right. A delete dialog names the object and the consequence, and starts on Hủy.
- Lists: filters in a titled card, reset at the right end, row actions right-aligned with Xóa last.

**Behaviour**

- Opening a screen with a form or filter puts the cursor in its first field; other screens leave it alone.
- `useFocusTrap` keeps Tab inside the top layer, closes on Esc and returns focus to the opener.
- `useFocusKeeper` covers controls that disappear after saving, deleting or closing a message: focus moves to the redrawn control, the same control in the next row, or the list heading.
- `MoneyField` groups digits while typing and keeps the caret in place. Text that is not a whole amount stays as typed, shows an error and blocks saving; it is never turned into another number.
- After saving, filters that would hide the saved row are cleared.
- Table headings stay visible while scrolling (`table-scroll`): under the top bar from 1366 px, inside a scroll box on narrower screens.
- `useUnsaved` compares a form with its last saved values. Leaving by menu, shortcut, Back, tree switch, sign-out or closing a dialog asks first only if something changed.
- Shortcuts are listed once in `utils/shortcuts.ts`; the menu, the "Phím tắt" dialog (`F1`) and the key handlers read that list. Plain keys do nothing while typing.

## 5. Charts

Plain HTML and CSS bars, no chart library. Each chart has a title and the unit. A single series has its value on top of each bar; two or more series have a legend with the values in rows under the axis.

- Series colours are fixed per meaning: 1 for births, income and single-series charts; 2 for marriages and expenses; 3 for deaths and balance (`--chart-1..3`). They pass the colour-blind and contrast checks on both panels.
- Long ranges are grouped (5, 10, 20 years; months, quarters, years for the fund). The report states the grouping under the chart.
- The gap between groups is at least three times the gap between bars of one group. Narrow screens scroll the chart sideways instead of squeezing it.
- Fund charts pick nghìn, triệu or tỷ đồng from the largest amount, and only cover the chosen dates: a balance bar is the balance at the end of its part of the range.
- On paper each series also gets its own fill pattern.

## 6. Print

`PrintSheet` replaces the screen on paper: A4, black on white. The title, tree name and period sit in the head of a wrapping table, so the browser repeats them with the column headings on every page.

## 7. Motion and sound

Panels fade in (`animate-unfurl`), and leaves or embers drift behind the login page and the pedigree (`AmbientInkCanvas`). Both stop under `prefers-reduced-motion`. Sound cues (`gameAudio.ts`) can be muted in the header.

## 8. Layout

- **Desktop (1280 px and wider)**: menu rail, top bar, content up to about 1360 px. Tables fit 1366 px without sideways scrolling.
- **Pedigree**: detailed plaques at a readable zoom; "Xem toàn cây" switches to name-only plaques and hides the right column so the whole tree fits. Searching scrolls to the first match and marks it; Enter or the Người trước, Người kế tiếp buttons step through the rest. Longevity feasts and the family note sit below the tree.
- **Mobile (390 px)**: menu drawer, bottom bar, stacked forms; wide tables scroll inside their card.
