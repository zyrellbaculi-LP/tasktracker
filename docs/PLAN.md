# TaskTracker — Build Plan

> **For Claude Code:** Build this app phase by phase (section 12). Finish each phase and check its acceptance criteria before you start the next one. The reference screenshots are in `docs/mockups/` (section 1.2). Match them closely: layout, colours, spacing and motion are all specified below. If something here conflicts with a screenshot, this document wins.

---

## 1. Overview

**TaskTracker** is a personal, **fully offline Windows desktop app** for logging the work tasks you finish each day. It groups them by week and lets you look back through a calendar.

- Header branding: **TaskTracker**, with *"Powered by Brainwave BPO Inc."* underneath
- One local user. There is no login. The "account" is only a username and a profile picture.
- No network access at runtime. All data stays on the machine.

### 1.1 Core user flow
1. Open the app. It lands on **Today**.
2. Fill in **Task Name**, **Type** (Course / Assignment), **Title** and optional **Notes**, then press **Save** (or `Ctrl+Enter`).
3. The task animates into the **Completed today** list on the right, and the counters and weekly bars update.
4. **History** shows a month calendar. Clicking a day pops up that day's tasks as coloured pills. A **Weekly Summary** stays on the right.
5. **Account** holds the username, profile picture, colour theme, behaviour toggles and backup/export.

### 1.2 Design references
Put these images in `docs/mockups/` (they come with this plan):

| File | Screen |
|---|---|
| `01-today-indigo.png` | Today, Indigo dark (default) |
| `02-history-calendar.png` | History calendar with a day popup open |
| `03-account-themes.png` | Account and settings, theme picker |
| `04-logo.png` | Logo, wordmark and icon sizes |
| `05-today-kyoto-light.png` | Today, Kyoto light |
| `06-today-kyoto-dark.png` | Today, Kyoto dark |
| `07-today-synthwave.png` | Today, Synthwave 01 |

Live interactive canvas (owner only): https://claude.ai/artifact/RpaBSUbtBwTBnowszyYCbX

The task names in the mockups are sample data. Real data comes from the user.

---

## 2. Product decisions (locked)

| Topic | Decision |
|---|---|
| **Task Name vs Title** | *Task Name* is the work done (e.g. "Storyboard revisions"). *Title* is the course or asset it was for (e.g. "Fire Safety Awareness – Module 3"). |
| **Type** | `course`: anything involving a course. `assignment`: everything else (graphics, videos, documents). |
| **Completion** | Every saved task counts as **completed**. There is no status field. |
| **Date** | Saved automatically as the local date/time when Save is pressed. The date chip on the form is display-only. |
| **Week** | ISO week, Monday–Sunday (e.g. `2026-W51`). Bar charts show **Mon–Fri**. Weekends appear on the calendar greyed out. A task can still land on a weekend (logged on a Saturday, or moved there in the edit dialog): weekend cells *with* tasks can be clicked to view and edit them, and week totals count all 7 days. |
| **Account** | Local only: a username plus an optional profile picture, used for display. |
| **Platform** | Windows 10/11 x64. Offline. |

---

## 3. Tech stack

| Concern | Choice | Notes |
|---|---|---|
| Shell | **Electron** (recent stable, pinned to a version better-sqlite3 ships prebuilt binaries for) | `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. A sandboxed preload must be **CommonJS**, so build it as `.cjs`, not `.mjs` |
| Build | **electron-vite** | Separate main, preload and renderer builds |
| UI | **React 18 + TypeScript (strict)** | Function components and hooks |
| Styling | **Tailwind CSS** + **CSS variables** for theme tokens | Tailwind colours map to `var(--…)` (section 8) |
| Animation | **Framer Motion** | `LayoutGroup`, `AnimatePresence`, `useReducedMotion` |
| Database | **better-sqlite3** 13+ (main process only) | Ships N-API prebuilt binaries in the npm package, so the same binary loads in Node and Electron: no rebuild, no C++ build tools. Its implicit `node-gyp rebuild` install script is denied in `package.json` `allowScripts` |
| Dates | **date-fns** | ISO week helpers: `getISOWeek`, `getISOWeekYear`, `startOfISOWeek` |
| Excel export | **exceljs** | Weekly and full exports |
| PDF export | Electron `webContents.printToPDF` on a hidden report window | No extra dependency |
| Packaging | **electron-builder** → NSIS installer | Per-user install |
| Tests | **Vitest** (logic, DB), **Playwright for Electron** (smoke E2E) | DB tests run in plain Node (`npm test`) thanks to the N-API binary |
| Fonts | **Inter**, **Space Grotesk**, bundled locally (`@fontsource/*`) | No Google Fonts calls, because the app is offline |
| Icons | **lucide-react** | Stroke icons, 2px stroke |

---

## 4. Project structure

```
tasktracker/
├─ electron.vite.config.ts
├─ electron-builder.yml
├─ package.json
├─ docs/mockups/                # reference PNGs
├─ resources/
│  ├─ icon.svg                  # logo source (section 8.5)
│  ├─ icon.ico                  # generated 16/32/48/256
│  └─ tray.png                  # 16 + 32 @2x
├─ src/
│  ├─ main/
│  │  ├─ index.ts               # app lifecycle, window, tray, single-instance lock
│  │  ├─ db.ts                  # open DB, migrations, WAL
│  │  ├─ repo/tasks.ts          # task queries
│  │  ├─ repo/settings.ts       # profile + settings
│  │  ├─ ipc.ts                 # ipcMain.handle registrations (validated)
│  │  ├─ export/excel.ts
│  │  ├─ export/pdf.ts
│  │  ├─ backup.ts
│  │  └─ tray.ts
│  ├─ preload/index.ts          # contextBridge → window.api (typed)
│  ├─ shared/types.ts           # Task, Settings, DTOs shared by main + renderer
│  └─ renderer/
│     ├─ index.html
│     ├─ main.tsx
│     ├─ app/App.tsx            # shell, tab routing, theme provider, splash
│     ├─ theme/themes.css       # all CSS variable sets (section 8.2)
│     ├─ theme/ThemeProvider.tsx
│     ├─ theme/decor/KyotoPetals.tsx
│     ├─ theme/decor/SynthGrid.tsx
│     ├─ components/            # Header, Tabs, Logo, Avatar, Button, Input,
│     │                         # Segmented, Switch, Badge, Toast, Card, Popover…
│     ├─ features/today/        # TaskForm, TodayList, TaskCard, WeekStrip
│     ├─ features/history/      # CalendarMonth, DayCell, DayPopover, WeekSummary
│     ├─ features/account/      # ProfileCard, ThemePicker, BehaviourToggles, DataTools
│     ├─ hooks/                 # useTasks, useSettings, useShortcuts, useWeek
│     └─ lib/week.ts            # week math (pure, unit-tested)
└─ tests/
```

---

## 5. Data model

Database file: `%APPDATA%\TaskTracker\tasktracker.db` (`app.getPath('userData')`). Use WAL mode. Track the schema version with `PRAGMA user_version` and run migrations in order on startup.

```sql
-- migration 1
CREATE TABLE tasks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  task_name   TEXT    NOT NULL CHECK (length(trim(task_name)) BETWEEN 1 AND 200),
  type        TEXT    NOT NULL CHECK (type IN ('course','assignment')),
  title       TEXT    NOT NULL DEFAULT '' CHECK (length(title) <= 200),
  notes       TEXT    NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
  date        TEXT    NOT NULL,            -- local date 'YYYY-MM-DD'
  time        TEXT    NOT NULL,            -- local time 'HH:mm'
  week_key    TEXT    NOT NULL,            -- ISO week 'YYYY-Www' e.g. '2026-W51'
  created_at  TEXT    NOT NULL,            -- ISO timestamp
  updated_at  TEXT    NOT NULL,
  deleted_at  TEXT                         -- soft delete (for Undo); purge after 30 days
);
CREATE INDEX idx_tasks_date ON tasks(date) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_week ON tasks(week_key) WHERE deleted_at IS NULL;

CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL                      -- JSON-encoded
);
```

**Settings keys** (with defaults):

| Key | Default | Values |
|---|---|---|
| `profile.username` | `"User"` | 1–40 chars |
| `profile.avatar` | `null` | data URL of a 256×256 PNG (cropped and resized in the renderer before saving) |
| `theme.palette` | `"indigo"` | `indigo` \| `kyoto` \| `synth` |
| `theme.mode` | `"dark"` | `light` \| `dark` \| `system` (ignored when palette is `synth`) |
| `behaviour.animations` | `true` | bool (also forced off when Windows reduce-motion is on) |
| `behaviour.launchAtStartup` | `false` | bool → `app.setLoginItemSettings` |
| `behaviour.minimiseToTray` | `true` | bool |

**Week math** (`lib/week.ts`, pure and unit-tested):
- Lives in `src/shared/week.ts` (the main process needs it to stamp `week_key`; the renderer imports it from there)
- `weekKey(date)` returns `` `${getISOWeekYear(d)}-W${pad(getISOWeek(d))}` ``
- `weekRange(weekKey)` returns `{ start: Monday, end: Sunday }`
- `monthGrid(year, month)` (month 1–12) returns rows of 7 days (Mon→Sun), covering the whole month, with the ISO week number for each row

---

## 6. IPC API (preload → `window.api`)

Every handler validates its input (with zod) in the main process. The renderer never touches SQLite or `fs` directly.

```ts
interface Api {
  tasks: {
    create(input: { taskName: string; type: TaskType; title: string; notes: string }): Promise<Task>;
    update(id: number, patch: Partial<TaskInput>): Promise<Task>;
    remove(id: number): Promise<void>;           // soft delete
    restore(id: number): Promise<Task>;          // undo
    byDate(date: string): Promise<Task[]>;       // ordered by time asc, then id asc
    byRange(from: string, to: string): Promise<Task[]>;
    countsByDate(from: string, to: string): Promise<Record<string, { course: number; assignment: number }>>;
    titleSuggestions(prefix: string, type?: TaskType): Promise<string[]>; // distinct, most-recent first, max 8
  };
  settings: { getAll(): Promise<Settings>; set<K extends keyof Settings>(k: K, v: Settings[K]): Promise<void> };
  data: {
    backup(): Promise<string | null>;            // save dialog → copies DB (via better-sqlite3 .backup())
    restore(): Promise<boolean>;                 // open dialog → validate → replace → reload
    exportWeekXlsx(weekKey: string): Promise<string | null>;
    exportWeekPdf(weekKey: string): Promise<string | null>;
    exportAllXlsx(): Promise<string | null>;
  };
  system: { setTitleBarTheme(themeClass: ThemeClass): Promise<void> }; // recolours window bg + title bar overlay
  // Windows light/dark and reduce-motion are read in the renderer via matchMedia
  // (prefers-color-scheme / prefers-reduced-motion), which Chromium keeps live.
}
```

---

## 7. Screens and components

Window: default **1280×800**, minimum **1100×700**, resizable. Use `titleBarStyle: 'hidden'` with `titleBarOverlay` (36px tall, "TaskTracker" in small muted text on the left as a drag region, native minimise / maximise / close on the right). This keeps Windows 11 Snap Layouts working. On every theme change, recolour the overlay with `win.setTitleBarOverlay({ color: --bg, symbolColor: --tx })`.

Every screen must fit at both the default and the minimum size. If a panel's content doesn't fit, it scrolls inside its own card; the window itself never scrolls.

### 7.1 App shell / Header (76px, bottom border)
- **Left:** logo mark (40×40, radius 12, accent background, glow shadow) plus the wordmark **Task**<span>**Tracker**</span>. "Tracker" is in the accent colour, Space Grotesk 700 at 21px, letter-spacing −0.02em. Under it: "Powered by Brainwave BPO Inc." in Inter 12px, muted.
- **Right:**
  - Tabs **Today · History · Account**: 14px, active tab is 600 weight with full text colour, inactive is muted. A 3px accent underline **slides** between tabs using a shared `layoutId`.
  - A divider, then a theme button (44×44, moon/sun icon that flips light/dark within the current palette; disabled for Synthwave). If the mode is Match Windows, a click switches to the opposite of what's showing and saves it as an explicit Light or Dark.
  - An avatar pill (34px circle with the avatar image or initial, plus the username). Clicking it opens Account.
- Keyboard: `Ctrl+1/2/3` switch tabs.

### 7.2 Today (reference `01`, `05`–`07`)
Split view: padding 24/28, gap 24.

**Left: "Log a task" form card** (440px wide, radius 18, padding 24, gap 16):
- Title "Log a task" (Space Grotesk 22/600). On the right, a **date chip**: calendar icon, "Thu 17 Dec 2026 · Week 51". It's live and display-only, and updates at midnight.
- **Task Name**: text input, required, placeholder "e.g. Storyboard revisions".
- **Type**: segmented control *Course | Assignment*, each with a coloured dot. The selected pill **slides** (Framer `layoutId`). Default is Course; the last-used type is remembered.
- **Title**: text input with **autocomplete** from previous titles (dropdown under the input; arrow keys to move, Enter to accept). The placeholder depends on the type ("Course name, e.g. …" / "Asset name, e.g. …").
- **Notes (optional)**: textarea, 68px tall, no resize.
- **Save task**: full width, 52px tall, accent background. Below it, the hint "or press Ctrl + Enter".
- Inputs are 44px tall, radius 10, `--sf2` fill, 1px `--bd` border. On focus: `--ac` border plus a 4px `--ring` halo.

**Right: "Completed today" panel**:
- Header: "Completed today", plus the subtitle "Newest at the bottom · hover a card to delete". On the right, three count chips: **N tasks**, **N Course** (course colours), **N Assignment** (assignment colours).
- A scrollable list of **TaskCards**:
  - **Layout:** a 4px coloured bar on the left, the task name (15/600), the title (13, muted), a type badge, the time (`HH:mm`), and a delete button that appears on hover.
  - **Interaction:** clicking a card opens an inline edit (the same fields in a small popover/dialog). Deleting soft-deletes the task and shows an **Undo** toast.
  - **Empty state:** a dashed box reading "Nothing logged yet today. Your first task will land here."
- **WeekStrip card** at the bottom:
  - **Left:** "THIS WEEK · 14–20 DEC", the total ("16 tasks"), and "Busiest day: Tuesday".
  - **Right:** Mon–Fri bars with counts above and day labels below. Today's bar is in the accent colour and the others use `--sf2`. Bars animate their height.

**Toast**: bottom centre, 340px, inverted colours (`--tx` background, `--bg` text). Messages: "Task saved to Week 51", "Task deleted [Undo]" and "Task restored". It closes itself after about 3.2s; the Undo toast stays about 5s. It doesn't close while the mouse is over it.

**Validation**: if Task Name is empty, the field **shakes** and gets an error border, and nothing is saved.

### 7.3 History: calendar (reference `02`)
- **Top bar:**
  - On the left: ‹ prev month, **"December 2026"** (Space Grotesk 24/600), › next month, and a **Today** button.
  - On the right: a filter segmented control **All | Course | Assignment**. It recolours and filters the counts and dots.
- **Weekday header:** WK, MON…SUN (12px uppercase, muted, letter-spacing .06em).
- **Month grid:** a 54px week-number column (W49…) plus 7 day columns, with 6px gaps. Show every week that touches the month: 4 to 6 rows (e.g. February 2027 fills exactly 4).
  - **Day cell** (a `button`, radius 12): about 112×92 at the default window size. Rows share the available height (minimum 64px), so a 6-row month fits at 800px and at 700px tall.
    - **Contents:** the day number at top left (today gets a filled accent circle; days outside the month are muted) and "N tasks" at top right. Along the bottom, a row of small **dots** (12×6, radius 3), one per task, in the Course (`--co`) and Assignment (`--as`) colours. If the dots don't fit the cell width, show as many as fit and then "+N".
    - **Weekends:** transparent background. Not clickable when empty; clickable like a weekday when they have tasks.
    - **Hover:** lifts 2px.
    - **Selected:** accent border plus a 3px ring.
  - **Week-number button:** clicking it selects that week, so the Weekly Summary updates. The selected week's number is tinted with the accent.
- **Day popover** (opens when a weekday, or a weekend day with tasks, is clicked):
  - **Size and position:** 360px wide, radius 16, accent border, large shadow. It sits **next to the clicked cell**: to the right for Mon–Wed, to the left for Thu–Sun, and anchored to the bottom for the last two rows.
  - **Header:** "Thursday 17 Dec" plus "3 tasks · Week 51", and a close button (×).
  - **Body:** tasks as **pills** (`rounded-full`, type-coloured background, border and dot, then the task name and "· HH:mm"). Pills **stagger in** (50ms apart). Hovering or keyboard-focusing a pill shows a tooltip with the Title and Notes. Clicking a pill opens the edit dialog.
  - **Empty day:** "No tasks logged this day."
  - **Closing:** Esc, clicking outside, × or clicking the same cell again. Focus moves into the popover when it opens and returns to the cell when it closes.
- **Weekly Summary** (right column, fills the rest of the width, about 320px):
  - **Title:** "Week 51 summary" plus the date range "14 Dec – 20 Dec". It follows the selected day or week.
  - **Total:** a big number (Space Grotesk 44/700) plus "tasks".
  - **Split bar:** Course vs Assignment (with a 3px gap), with labels in the type colours.
  - **Bars:** Mon–Fri. The selected day is in the accent colour and the rest use `--bd`.
  - **Stats box:** "Busiest day" and "Daily average" (total ÷ days that have tasks).
  - **Export this week:** **Excel (.xlsx)** (primary button) and **PDF report** (secondary).

### 7.4 Account and settings (reference `03`)
Two cards: **Your profile** (360px) and **Settings** (fills the rest).

**Your profile:**
- A 128px avatar circle with a 44px camera button at the bottom right. The button opens a file dialog (PNG/JPG). Then a simple **crop-to-circle** dialog (drag + zoom) saves a 256px PNG data URL.
- Helper text: "PNG or JPG, cropped to a circle. Stored only on this computer."
- Username input, then **Save profile**.

**Settings:**
- **Colour theme:**
  - Three **theme cards** (Indigo, Kyoto, Synthwave 01), each with a mini preview: background, card, a course bar, an assignment bar and an accent square. The selected card has an accent border and ring.
  - Subtitles: "Default · light & dark", "Cherry blossom · light & dark", "Neon glow · dark only".
  - On the right of the section header: a **Light | Dark | Match Windows** segmented control. It's disabled for Synthwave.
  - Changes apply **immediately** and are saved.
- **Behaviour:**
  - **Animations** switch (subtitle: "Off follows Windows' reduce-motion setting"). When Windows reduce-motion is on, the switch shows off and is disabled.
  - **Launch at Windows startup** switch ("Opens minimised to the system tray").
  - **Minimise to tray on close** switch ("Keeps TaskTracker running in the system tray"). It isn't in mockup `03`; add it as a third row in the same style.
- **Your data:**
  - Buttons: **Back up now** · **Restore from backup** · **Export all (.xlsx)**.
  - The data path is shown underneath in small muted text.

### 7.5 Splash / launch
A short (≤600ms) in-app intro: the logo mark scales and rotates in, and the check-wave stroke **draws** (stroke-dashoffset). Then the panels slide in (left panel from −24px x, right panel from +24px x, 100ms later) and the cards stagger. Skip it entirely when reduced motion is on.

### 7.6 System tray
Tray icon with the menu: **Open TaskTracker**, **Log a task…** (focuses the Task Name field), **Quit**. Closing the window minimises it to the tray when `minimiseToTray` is on. Use a single-instance lock: a second launch focuses the existing window.

---

## 8. Design system

### 8.1 Typography
- Headings: **Space Grotesk** 500/600/700. Body and UI: **Inter** 400/500/600.
- Scale: 12 (labels, meta), 13 (secondary), 14 (body/UI), 15 (card titles, buttons), 18 (card headings), 22 (panel titles), 24 (month title), 30/44 (big numbers).
- Section labels: 12px, 600, uppercase, letter-spacing .06em, `--mt`.

### 8.2 Theme tokens
Put these in `themes.css`. `ThemeProvider` sets **one** class on `<html>`: `indigo-d | indigo-l | kyoto-l | kyoto-d | synth`.

| Token | Meaning | indigo-d | indigo-l | kyoto-l | kyoto-d | synth |
|---|---|---|---|---|---|---|
| `--bg` | window background | `#0E1120` | `#F3F4F9` | `#FFF5F7` | `#1A1220` | `#0D0221` |
| `--sf` | surface / card | `#161A2C` | `#FFFFFF` | `#FFFFFF` | `#241A2C` | `#160935` |
| `--sf2` | input / raised fill | `#1F2440` | `#ECEEF6` | `#FCEAF0` | `#2E2238` | `#211046` |
| `--bd` | border | `#2C3252` | `#D9DCE8` | `#F2CFDB` | `#4A3550` | `#7B2FBF` |
| `--tx` | text | `#EEF0FA` | `#151829` | `#3A1F2B` | `#FBEFF3` | `#FFF2FF` |
| `--mt` | muted text | `#A3A9C8` | `#555C7A` | `#7A5566` | `#CDB3C0` | `#C9A9EE` |
| `--ac` | accent | `#7C8CFF` | `#4F5BD5` | `#B23A63` | `#F4A6C0` | `#FFD319` |
| `--acx` | text on accent | `#0E1120` | `#FFFFFF` | `#FFFFFF` | `#1A1220` | `#1A0533` |
| `--co` | Course colour | `#2DD4BF` | `#0F766E` | `#3A7346` | `#A3D9A0` | `#2DE2E6` |
| `--cob` | Course tint background | `rgba(45,212,191,.14)` | `rgba(15,118,110,.10)` | `rgba(63,122,75,.12)` | `rgba(163,217,160,.14)` | `rgba(45,226,230,.14)` |
| `--as` | Assignment colour | `#FBBF24` | `#A84D08` | `#B8432F` | `#FFB08A` | `#FF3864` |
| `--asb` | Assignment tint background | `rgba(251,191,36,.14)` | `rgba(180,83,9,.10)` | `rgba(184,67,47,.10)` | `rgba(255,176,138,.14)` | `rgba(255,56,100,.16)` |
| `--er` | error | `#FF7A85` | `#C62839` | `#B8432F` | `#FF8A8A` | `#FF3864` |
| `--ring` | focus halo | `rgba(124,140,255,.25)` | `rgba(79,91,213,.22)` | `rgba(178,58,99,.22)` | `rgba(244,166,192,.25)` | `rgba(45,226,230,.45)` |
| `--sh` | accent glow shadow | `rgba(124,140,255,.35)` | `rgba(79,91,213,.3)` | `rgba(178,58,99,.3)` | `rgba(244,166,192,.35)` | `rgba(255,211,25,.6)` |
| `--pt` | petal colour (Kyoto) | — | — | `#F5A3BD` | `#F4A6C0` | — |

Map them in Tailwind: `colors: { bg: 'var(--bg)', sf: 'var(--sf)', … }`. Never hard-code theme colours in components. All text pairs above meet WCAG AA (4.5:1), including type-coloured text on its own tint over `--sf`. Keep it that way: a unit test checks these pairs for all 5 themes.

Course and Assignment colours must be used **everywhere** that type appears: badges, dots, bars, pills, filter labels and card side bars.

### 8.3 Shape, spacing and elevation
- Radius: inputs and buttons 10–12, cards 14, panels 18, pills `999px`, calendar cells 12.
- Spacing scale: 4 / 6 / 8 / 10 / 12 / 16 / 20 / 24 / 28 / 32.
- Shadows: popover `0 20px 50px rgba(0,0,0,.5)`, toast `0 12px 32px rgba(0,0,0,.35)`, logo `0 4px 14px var(--sh)`.
- Touch/click targets are at least 40px, mostly 44px.

### 8.4 Theme-specific decoration

**Kyoto (kyoto-l / kyoto-d):** `<KyotoPetals/>` is fixed, `pointer-events:none`, and sits *behind* the panels (z-index 0; panels are z-index 1).
- A 5-petal **cherry blossom** SVG (84px, opacity .45) in the header gap between the wordmark and the tabs. It must not overlap the tab labels (in mockups `05`/`06` it touches "History"; follow this text, not the mockup).
- A large blossom (220px, opacity .3) peeking from the bottom-left corner.
- About 8 small **falling petals** (18px): `left` spread across the width, random start offset, 9–15s loop. Each drifts down about 580px and right about 90px, rotates 320°, and fades in and out at the ends.
- Blossom geometry (viewBox 0 0 24 24): petal path `M12 12c-2-3-2.4-6.6 0-9 2.4 2.4 2 6 0 9z`, repeated at rotations 0/72/144/216/288 around (12,12), filled `--pt`, with a centre circle r=1.6 filled `--ac`. Falling petal: `M12 21c-5-4-7-9-4-15 2 2 3 2 4 0 1 2 2 2 4 0 3 6 1 11-4 15z`.

**Synthwave 01 (synth, dark only):** an old-school neon look in purple, gold, red and blue.
- **Neon outline** on panels, task cards, the week strip and the popover: `border-color:#FF2BD6; box-shadow: 0 0 0 1px #FF2BD6, 0 0 16px rgba(255,43,214,.55), inset 0 0 14px rgba(255,43,214,.12)`.
- **Gold glow** on primary buttons, the logo tile, the active tab underline and the avatar: `box-shadow: 0 0 18px rgba(255,211,25,.7)`.
- **Neon text** on panel headings: `text-shadow: 0 0 6px #FF2BD6, 0 0 18px rgba(255,43,214,.7)`.
- Inputs get a **cyan border** (`#2DE2E6`). On focus: `0 0 0 1px #2DE2E6, 0 0 16px rgba(45,226,230,.6)`.
- `<SynthGrid/>`: a retro **perspective grid** across the bottom 260px of the window. It's made of magenta grid lines (`repeating-linear-gradient` at 60px spacing, opacity .5) with `transform: rotateX(62deg)`, and scrolls towards the viewer (background-position loop, 3s). Optionally, make panel backgrounds slightly transparent (`rgba` of `--sf` at .92) so the grid shows through.
- Implement these as `.synth .glow`, `.synth .gold`, `.synth .neon` utility classes, or with Tailwind `synth:` variants. Components add the classes everywhere, and they only take effect in Synthwave.

### 8.5 Logo
- **Concept:** a checkmark whose stroke keeps going as a brainwave. It means "task done" and points to Brainwave BPO.
- **Mark:** a rounded square (radius ≈ 27% of its size) filled with `--ac`. Inside it, a stroke-only path in `--acx`. Stroke width is 2.6 at large sizes and up to 3.4 at 16px, with round caps and joins:
  ```svg
  <svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3.5 12.5 8 17l4.5-8.5L15 13l5.5-8.5"/>
  </svg>
  ```
- **Wordmark:** "Task" in `--tx` and "Tracker" in `--ac`, Space Grotesk 700, tight tracking.
- **App icon** (`resources/icon.svg`): use the Indigo dark colours (`#7C8CFF` tile, `#0E1120` stroke). Export to `icon.ico` (16, 32, 48, 256) and the tray PNGs with a script (e.g. `sharp` + `png-to-ico`, run as `npm run icons`).
- **Usage:** 96px for the installer and Start menu, 48/32px for the taskbar and window, 16px for the tray.

---

## 9. Motion spec (Framer Motion)

Defaults: easing `[0.2, 0.8, 0.2, 1]`. Durations: 200ms for micro-interactions, 300–500ms for entrances and layout changes.

| Element | Motion |
|---|---|
| App launch | Splash mark scales 0.8→1 and rotates −8°→0, and the stroke draws (500ms, so the splash stays within 600ms). Panels slide in from ±24px x (the right one 100ms later). Cards stagger 80ms apart. |
| Tab switch | The underline slides (`layoutId="tab-underline"`). Page content crossfades and slides 12px (`AnimatePresence mode="wait"`). |
| Inputs | Border colour and halo fade in over 200ms on focus. |
| Validation error | The field shakes: x `[0,-6,6,-6,6,0]` over 450ms. |
| Type toggle | The selected pill slides (`layoutId`), and the dot colour cross-fades. |
| Save | The button content swaps "Save task" → ✓ "Saved" for 1.8s. The new card enters with x 24→0, scale .97→1 and opacity 0→1, and the list reflows (`layout`). Counters tick up (animated number). Week bars animate their height. |
| Delete | The card's height and opacity collapse to 0 over 250ms. The toast slides up 16px. Undo reverses this. |
| Hover | Buttons lift 1px and compress to 0.97 when pressed. Cards and calendar cells lift 2px, and the card border changes to the accent colour (in Synthwave, the neon glow brightens instead). |
| Calendar | Rows stagger in 60ms apart. The popover scales .94→1 with a fade (300ms). Pills stagger in 50ms apart (y 8→0, scale .9→1). |
| Theme change | A **circular reveal** grows from the theme button. Use the View Transitions API (`document.startViewTransition`) with `clip-path: circle()`; Electron's Chromium supports it. Fallback: colour transitions on background, border and text over 350ms. |
| Switches | The knob slides 20px with a spring. |
| Kyoto | Falling petals loop continuously (section 8.4). |
| Synthwave | The grid scrolls in a loop. The neon glow can optionally pulse very gently (opacity .9↔1, 4s). |

**Reduced motion:** if Windows "Show animations" is off (`prefers-reduced-motion`) **or** Settings → Animations is off, wrap the app in `MotionConfig reducedMotion="always"`. Also turn off the petals, the grid scroll and the splash, and make the theme change instant. Every element must look correct with no animation at all, so nothing should *start* hidden and rely on an animation to appear. Note that `MotionConfig reducedMotion="always"` only turns off transform and layout animations; opacity fades still play. So under reduced motion, also pass `initial={false}` (or a zero-duration transition) to entrances. Follow this rule from Phase 1 onward, not only in Phase 8.

---

## 10. Feature details

- **Edit task:** clicking a TaskCard or a calendar pill opens an edit dialog with the same fields plus the date (a date picker, so tasks can be moved to another day). Saving recomputes `week_key`.
- **Delete and Undo:** soft delete plus a toast with Undo (about 5s). Purge rows with `deleted_at` older than 30 days on startup.
- **Title autocomplete:** distinct titles from previous tasks, filtered by prefix (case-insensitive; escape `%` and `_` in the `LIKE` pattern). Same-type titles first, then most recent first, max 8.
- **Keyboard shortcuts:**
  - `Ctrl+Enter`: save the form.
  - `Ctrl+1/2/3`: switch tabs.
  - `Ctrl+N`: focus Task Name.
  - `Esc`: close a popover or dialog.
  - `PageUp/PageDown` on History: previous/next month. (Arrow keys move focus between day cells; see section 11.)
  - `T` on History: jump to today.
  - Single-key and arrow shortcuts never fire while focus is in a text field.
- **Export week (.xlsx):**
  - **Week sheet:** a header row (Date, Day, Time, Task Name, Type, Title, Notes) with bold header styling, auto column widths and frozen panes.
  - **Summary sheet:** totals by type and by day.
  - **Default file name:** `TaskTracker_2026-W51.xlsx`.
- **Export all (.xlsx):** one sheet with every task, plus a sheet per month or summary. That part is optional.
- **Export week (PDF):** render a clean, print-styled report page (logo, week range, summary, table grouped by day) in a hidden `BrowserWindow`, then `printToPDF` (A4).
- **Backup:** `db.backup(path)` to a user-chosen location. The default name is `TaskTracker-backup-YYYY-MM-DD.db`.
- **Restore:**
  - Open a `.db` file read-only and check it: `PRAGMA integrity_check`, the expected tables, and a `user_version` no newer than the app's (older is fine; migrations run on reopen).
  - Confirm with the user, warning that this replaces the current data.
  - Take an automatic safety backup of the current DB first.
  - Checkpoint and close the DB, then delete its `-wal` and `-shm` files. Leftover WAL files would be replayed onto the restored DB and corrupt it.
  - Copy the backup to a temp file next to the DB, rename it into place, reopen, run migrations and reload the renderer.
- **Launch at startup:** `app.setLoginItemSettings({ openAtLogin, args: ['--hidden'] })`, only when `app.isPackaged` (in dev it would register `electron.exe`). When started with `--hidden`, go straight to the tray.
- **Midnight rollover:** a timer refreshes the date chip and the "today" list. Also refresh on `powerMonitor` `resume`, because timers drift while the PC sleeps.

---

## 11. Accessibility and quality
- Use real `<button>`, `<input>` and `<label>` elements. Icon-only buttons need an `aria-label`. The calendar is a grid of buttons with labels such as "Thursday 17 December, 3 tasks". Arrow keys move focus between cells (roving `tabindex`), skipping disabled ones.
- Focus is always visible (the `--ring` halo). The popover traps focus and returns it to the cell on close.
- Colour is never the only signal: type badges and pills also carry the text "Course" / "Assignment" or a tooltip.
- Text contrast is AA in every theme (section 8.2).
- Security: CSP `default-src 'self'; img-src 'self' data: blob:` (the avatar is a data URL); no remote content; all IPC input is validated; the renderer is sandboxed. The dev server needs a looser CSP for Vite's hot reload, so use a separate dev policy and never ship it.

---

## 12. Build phases (with acceptance criteria)

**Phase 1: Scaffold**
- A git repo (one commit per phase), npm, current Node LTS. electron-vite + React + TS + Tailwind + Framer Motion + local fonts. A secure BrowserWindow (1280×800, min 1100×700) and the title bar (section 7).
- ✅ `npm run dev` opens the window. ✅ `npm run build` succeeds. ✅ Lint and typecheck are clean.

**Phase 2: Data layer**
- `db.ts` with migrations, `repo/tasks.ts`, `repo/settings.ts`, IPC plus the typed preload, `lib/week.ts`.
- ✅ Vitest covers create/list/update/soft-delete/restore, week keys at year boundaries (e.g. 2026-12-31 → `2026-W53`, 2027-01-04 → `2027-W01`), and month grids.

**Phase 3: Theme system and shell**
- `themes.css` (all 5 sets), ThemeProvider (palette + mode + Match Windows via `nativeTheme`), Header (logo, wordmark, tabs with the sliding underline, theme button, avatar pill), tab routing.
- ✅ Switching between all 5 theme classes recolours everything, with no hard-coded colours left. ✅ Match Windows follows the OS live.

**Phase 4: Today screen**
- TaskForm (validation shake, segmented Type, autocomplete, Ctrl+Enter), TodayList (TaskCard, edit, delete + Undo toast), count chips, WeekStrip.
- ✅ Saving adds a card with the entrance animation and survives a restart. ✅ An empty Task Name shakes and doesn't save. ✅ Undo restores the task in its original position.

**Phase 5: History calendar**
- CalendarMonth, DayCell (dots, counts, today/selected/weekend states), month navigation, type filter, DayPopover (placement rules, pills, tooltips, keyboard), WeekSummary (follows the selection), export buttons wired in Phase 7.
- ✅ Clicking any weekday opens the popover next to it with the right pills. ✅ Clicking a W## label updates the summary. ✅ The filter changes the dots and counts.

**Phase 6: Account and settings**
- Profile (avatar crop to 256px, username), ThemePicker cards and the mode segmented control (disabled for Synthwave), Animations and Launch-at-startup switches.
- ✅ Theme changes apply instantly with the circular reveal and persist. ✅ The username and avatar show in the header.

**Phase 7: Data tools**
- Excel week/all export, PDF week report, backup, restore (with a confirmation step).
- ✅ The exported .xlsx opens in Excel with the correct rows. ✅ The PDF looks clean. ✅ A backup can be restored into a fresh, empty data folder (checked again on a real install in Phase 9).

**Phase 8: Theme decoration and motion polish**
- KyotoPetals, SynthGrid and the neon/gold glow utilities, the splash, every row of the motion table (section 9), and reduced motion.
- ✅ All three palettes match mockups `01`, `05`, `06`, `07`. ✅ With Windows animations off, nothing moves and nothing is hidden.

**Phase 9: Tray, startup and packaging**
- Tray menu, minimise to tray, single-instance lock, `--hidden` start, icons generated from `icon.svg`, NSIS installer via electron-builder.
- ✅ The installer installs, the Start menu and taskbar icons show the logo, the app launches at login when enabled, and an uninstall leaves the user data intact.

**Phase 10: Tests and hardening**
- Playwright-Electron smoke test: log a task → it appears on Today → it appears in History's popover → export the week. Playwright can't click native save dialogs, so a test-only env var (e.g. `TASKTRACKER_EXPORT_DIR`) skips the dialog and writes straight to a temp folder. Then perf checks (opening a month with about 500 tasks feels instant) and a CSP check.

**Phase 11: First-run welcome and profile setup**
- One-time onboarding (username → avatar → all set) per `docs/PHASE-11-ONBOARDING.md`, mockups `08`–`10`; tagged `Avatar` setting with five bundled animal avatars; migration v2; `onboarding.status/complete` and `profile.pickImage` IPC; shared `Avatar` and `AvatarPicker`, reused in Account's "Change picture" popover and the PDF report.
- ✅ A fresh install opens on Welcome with no header or shortcuts; an empty name can't continue; Skip leaves the initial; Start tracking opens Today and a restart skips Welcome. ✅ An existing install with a username and tasks upgrades without onboarding, and an old photo still shows.

---

## 13. Packaging notes (`electron-builder.yml`)
- `appId: com.brainwavebpo.tasktracker`, `productName: TaskTracker`
- `win.target: nsis`, `win.icon: resources/icon.ico`
- `nsis: { oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true, createDesktopShortcut: true }`
- `asarUnpack: ["**/node_modules/better-sqlite3/**"]`
- `npmRebuild: false`: better-sqlite3 13+ ships an N-API binary that already works in Electron, and a rebuild needs C++ build tools
- The app is unsigned for now; Windows SmartScreen will warn on first run. That's expected for a personal app.

---

## 14. Out of scope (later ideas)
- Cloud sync or multiple devices
- Time tracking (start/stop timers per task)
- Project/client fields, tags
- Charts beyond the weekly summary (monthly trends)

> Note: the History and Account mockups show only some themes, but **every screen** uses the same theme tokens and decorations (section 8).

---

## 15. Revision notes (v2)

These are clarifications and fixes only. The features, screens, design and motion are unchanged.

- **Conflicts settled:** splash stroke is 500ms; Undo toast is 5s, other toasts 3.2s; calendar dots use the type tokens; Synthwave hover brightens the glow; month nav is `PageUp/PageDown` so arrow keys can move between day cells.
- **Gaps filled:** weekend tasks can be viewed and edited, and count in totals; "Minimise to tray on close" switch added; theme button behaviour under Match Windows; disabled Animations switch under Windows reduce-motion; a tiebreak when sorting by time; refresh on wake from sleep; tooltips on keyboard focus.
- **Layout:** calendar rows flex so 6-row months fit; "+N" when dots overflow; panels scroll inside their card at small sizes.
- **Build risks:** title bar uses `titleBarOverlay`; CommonJS preload; Vitest runs DB tests under Electron's Node; CSP allows `data:` images; safe WAL-aware restore; login item only when packaged; test hook for export dialogs.
- **Contrast:** Indigo light `--as` `#B45309`→`#A84D08` and Kyoto light `--co` `#3F7A4B`→`#3A7346`, so badge text passes AA on its tint.
