# Design System: Gia Phả Việt

Visual system of **Hệ Thống Quản Lý Cây Gia Phả** (Nhóm 16, SE104.R11, UIT). The look is plain and modern: white cards on a light grey page, a white menu, and the red of the seal logo for everything the user can act on. Every frame, button and icon is drawn with the stroke of that logo: thick, square, slightly uneven, with small cut corners. There is no other ornament.

Values live in [`src/index.css`](./src/index.css). Pages use token classes (`text-strong`, `bg-panel`, `border-line`…); no page contains a hex colour.

## 1. Themes

Light is the default. `Alt+T` or the header button switches to dark. Both themes use the same token names and the same roles, so a component is written once.

## 2. Colour roles

| Token | Role | Light | Dark |
| :--- | :--- | :--- | :--- |
| `strong` | Headings, names, amounts | `#1d1918` | `#f4f1f0` |
| `normal` | Body and table text | `#474140` | `#cfc9c7` |
| `muted` | Hints, units, secondary data | `#6a6260` | `#a59d9b` |
| `action` | Links, active tabs | `#a61c1c` | `#f2958d` |
| `action-fill` | Main buttons and the active menu item, with `on-fill` text | `#a61c1c` | `#b02a28` |
| `success`, `warning`, `danger` | State text, always with words | `#1c6b45`, `#6f5500`, `#b0430a` | `#7fd1a6`, `#e8cb62`, `#f5a462` |
| `page`, `panel`, `raised`, `well`, `field` | Background, card, table head, inset, input | neutral grey and white | neutral black |
| `line`, `line-strong` | Dividers, control borders (at least 3:1) | `#e5e2e1`, `#8c8482` | `#353131`, `#7f7674` |
| `carved`, `branch` | Pedigree plaque frames, pedigree lines | `#564b49`, `#857a77` | `#a39895`, `#8a7f7c` |

- Logo red is the only action and selection colour. It fills small areas (buttons, the active menu item), never a page or card background, and is never used for body text or amounts.
- Because the main colour is red, deleting and errors use burnt orange (`danger`) instead. A delete button is always an outline with a bin icon and is never filled, so it cannot be mistaken for the main button.
- The `*` of a required field is red.
- Green is only for a good state (saved, living, paid), always with words. The focus ring is near-black or near-white so it also shows on red.
- All text is at least 4.5:1 on its background. Text over a picture sits on an opaque panel.

## 3. Typography

- One family, **Be Vietnam Pro**, on screen and on paper. Eight subset files (400–700, Latin and Vietnamese) are bundled in `src/assets/fonts`, so no internet is needed. `them-so-deu-cot.py` in the same folder is the script that added equal-width digits (`tnum`) to them; tables and amounts use it.
- Table, form and button text is 14 px or more; nothing is below 12 px at the default zoom of the pedigree. "Chữ lớn" scales the root from 16 px to 18 px and everything follows.
- Headings use sentence case. No all-caps labels except printed titles.

## 4. Shared components (`src/components/ui`)

| File | Contents |
| :--- | :--- |
| `actions.tsx` | One component per common action: `SaveButton`, `AddButton`, `EditButton`, `CancelButton`, `CloseButton`, `PrintButton`, `ExportCsvButton`, `ResetFilterButton`, `RetryButton`, and `FormActions` |
| `Dialog.tsx` | `ModalDialog`, `SideDrawer`, `ConfirmDialog`, `DeleteButton`, `FeedbackDialog` |
| `Field.tsx` | `HeritageForm`, `Field`, `MoneyField` |
| `Primitives.tsx` | `PageHeader`, `HeritageCard`, `FieldGroup`, `FeedbackBanner`, `StatusBadge`, `SegmentedControl` |
| `Charts.tsx` | `ColumnChart`, `BarChart` |
| `PeriodPicker.tsx`, `DateInput.tsx`, `PrintSheet.tsx` | Period filter, date entry, printed sheet |

Do not write a page-level button for an action that already has a component: text, icon, colour and size come from `actions.tsx`.

The result of saving or deleting data on a page is a `FeedbackDialog`: a small box in the middle of the screen with one Đóng button that already has the focus, so Enter or Esc closes it and the cursor goes back to the form. When that page closes right after saving, call `showSuccess` and the box is shown from the app root. Everything else stays where the user is looking, as in most apps: a wrong value is explained under its field, a login error or an error inside an open dialog is a `FeedbackBanner` at the top of that form, data that failed to load or a lost connection is a `FeedbackBanner` on the page (with Thử lại), and a changed password is a short `showToast` in the corner.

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

### Text on screen

- A page has its title and actions, nothing more: no line above the title, no sentence under it.
- Do not explain what the labels already say. Always keep field labels, the red `*` and its note, units, allowed ranges, empty states and error messages.
- A rule people need only now and then goes in `help` on `HeritageCard`: a `?` button beside the card title shows it, by mouse or keyboard.

## 5. Charts

Plain HTML and CSS bars, no chart library. Each chart has a title and the unit. A single series has its value on top of each bar; two or more series have a legend with the values in rows under the axis.

- Series colours are fixed per meaning: red for single-series charts (`--chart-0`); teal for births and income, gold for marriages and expenses, violet for deaths and balance (`--chart-1..3`). They pass the colour-blind and contrast checks on both panels.
- Long ranges are grouped (5, 10, 20 years; months, quarters, years for the fund). The report states the grouping under the chart.
- The gap between groups is at least three times the gap between bars of one group. Narrow screens scroll the chart sideways instead of squeezing it.
- Fund charts pick nghìn, triệu or tỷ đồng from the largest amount, and only cover the chosen dates: a balance bar is the balance at the end of its part of the range.
- On paper each series also gets its own fill pattern.

## 6. Print

`PrintSheet` replaces the screen on paper: A4, black on white. The title, tree name and period sit in the head of a wrapping table, so the browser repeats them with the column headings on every page.

## 7. Motion and sound

Panels fade in (`animate-unfurl`). Both stop under `prefers-reduced-motion`. Sound cues (`gameAudio.ts`) can be muted in the header.

## 8. Layout

- **Desktop (1280 px and wider)**: white menu with an icon and a short label per screen (`components/layout/menu.ts`; the shortcut is in the tooltip and the `F1` dialog), top bar, content up to about 1360 px. Tables fit 1366 px without sideways scrolling.
- **Carved strokes** (from the logo seal) are only for things you press, the current selection and data marks: buttons, the red mark under a selected item, chart bars and the pedigree. Cards, inputs, tables, dialogs, messages, labels and icons are plain: thin border, rounded corners. `utils/carved.ts` makes the shapes; the same item always gets the same cut.
  - `frame` is the button border. Pick the colour with `frame-line`, `frame-line-strong`, `frame-action`, `frame-danger`… It is a `border-image` made by `utils/carvedFrames.ts` from the current colours whenever the theme changes, so it takes no space and never cuts off the focus ring.
  - `CarvedMark` is the solid red mark under the selected item of the menu, the phone bar and segmented controls. Chart bars use the same rough edge.
  - Pedigree plaques, lines and initials are `clip-path` shapes. Initials are small seals: red for men, pale red for women and spouses, dark for the deceased.
  - The sign-in page is plain dark lacquer red (`login-scene`, no picture) with `SealTitle`, the square GIA / PHẢ lettering taken from the logo, in white and without a box; the sign-in card uses the same white as every card. This is the only red background; work screens stay neutral. Use `SealTitle` there only; every other text stays in the one interface font.
  - Printed pages have no carved strokes.
- **Pedigree**: the tree gets the whole width and, from 1024 px, exactly the height left under the top bar; it scrolls and drags inside its own frame. The key figures are one line above it. Charts, death anniversaries, longevity feasts and the family note are in a panel that slides in from the right ("Thống kê, lịch giỗ"); the button shows a count when an anniversary is near. "Xem toàn cây" switches to name-only plaques sized to fit the frame. Searching scrolls to the first match and marks it; Enter or the Người trước, Người kế tiếp buttons step through the rest.
- **Mobile (390 px)**: menu drawer, bottom bar, stacked forms; wide tables scroll inside their card.
