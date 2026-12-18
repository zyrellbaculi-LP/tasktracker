<div align="center">

<img src="docs/images/logo.png" alt="TaskTracker logo" width="96" height="96">

# TaskTracker

**Log the work you finish each day, see your weeks at a glance, and report on them in one click.**

Powered by Brainwave BPO Inc.

![Platform: Windows 10/11](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-4f5bd5)
![Version 0.2.0](https://img.shields.io/badge/version-0.2.0-4f5bd5)
![Works offline](https://img.shields.io/badge/works-offline-2bb5a0)
![Electron 45](https://img.shields.io/badge/Electron-45-47848f)

[**Download for Windows**](https://github.com/zyrellbaculi-LP/tasktracker/releases/latest) · [Features](#features) · [Installation](#installation) · [Building from source](#building-from-source)

<br>

<img src="docs/images/today-indigo-dark.png" alt="The Today screen: the Log a task form beside today's completed tasks and this week's totals" width="880">

</div>

---

## Overview

TaskTracker is a Windows desktop app for logging the tasks you complete during the working day: courses you build and design assignments you deliver. Each entry takes a few seconds. Your history builds into a calendar and weekly summaries, which you can export to Excel or a PDF report.

Everything stays on your computer. TaskTracker needs no account, server or internet connection.

## Features

| | |
|---|---|
| **Quick setup** | A short welcome on first launch asks for your name, then lets you pick one of five animal avatars or crop your own photo. You can change it anytime in Account. |
| **Fast logging** | Enter a task name, choose **Course** or **Assignment**, add a title and optional notes, then save with `Ctrl+Enter`. Titles you used before are suggested as you type. |
| **Today at a glance** | Today's tasks appear as cards with their times, beside counts by type and a bar chart of the current week. |
| **History calendar** | A month view shows how many tasks you logged each day. Click a day to see its tasks, filter by type, and edit, move or delete any entry, with Undo. |
| **Weekly summary** | Totals, the split between courses and assignments, your busiest day and your daily average for any week. |
| **Exports and reports** | Export a week, or everything, to Excel (.xlsx), or print a formatted weekly PDF report with your name and picture. |
| **Backup and restore** | Save a full backup in one click. Restoring checks the file first and keeps a safety copy of your current data. |
| **Five themes** | Indigo (light and dark), Kyoto cherry blossom (light and dark) and Synthwave, or follow the Windows light/dark setting. |
| **Stays out of the way** | Minimise to the system tray, start with Windows, and log a task straight from the tray menu. |
| **Accessible** | Works fully from the keyboard, with visible focus, labelled controls, and reduced motion when Windows asks for it. |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/images/history-indigo-dark.png" alt="History: a month calendar with a day's tasks open in a popover and the week summary"></td>
    <td width="50%"><img src="docs/images/account-indigo-dark.png" alt="Account: the Change picture popover open beside the theme choice, behaviour settings and data tools"></td>
  </tr>
  <tr>
    <td align="center"><b>History</b>: every day's work, a week summary and exports</td>
    <td align="center"><b>Account</b>: profile picture, themes, settings and your data</td>
  </tr>
</table>

### First-run welcome

<table>
  <tr>
    <td width="33%"><img src="docs/images/welcome-name.png" alt="Welcome step 1: the username field beside the TaskTracker welcome panel"></td>
    <td width="33%"><img src="docs/images/welcome-avatar.png" alt="Welcome step 2: five animal avatars and an Upload photo tile, with Cat selected"></td>
    <td width="33%"><img src="docs/images/welcome-done.png" alt="Welcome step 3: the chosen panda avatar and a Start tracking button"></td>
  </tr>
  <tr>
    <td align="center"><b>1.</b> Your name</td>
    <td align="center"><b>2.</b> A profile picture (optional)</td>
    <td align="center"><b>3.</b> All set</td>
  </tr>
</table>

### Themes

<table>
  <tr>
    <td width="33%"><img src="docs/images/today-indigo-light.png" alt="The Today screen in the Indigo light theme"></td>
    <td width="33%"><img src="docs/images/today-kyoto-light.png" alt="The Today screen in the Kyoto light theme"></td>
    <td width="33%"><img src="docs/images/history-synthwave.png" alt="The History screen in the Synthwave theme"></td>
  </tr>
  <tr>
    <td align="center"><b>Indigo</b>, light</td>
    <td align="center"><b>Kyoto</b>, light</td>
    <td align="center"><b>Synthwave</b></td>
  </tr>
</table>

## Installation

1. Download **`TaskTracker-Setup-0.2.0.exe`** from the [latest release](https://github.com/zyrellbaculi-LP/tasktracker/releases/latest).
2. Run it and follow the steps. TaskTracker installs for your Windows account only and does not need administrator rights.
3. Open **TaskTracker** from the Start menu or the desktop shortcut.

> [!NOTE]
> The installer is not code-signed yet, so Windows SmartScreen may warn you the first time. Choose **More info**, then **Run anyway**.

**System requirements:** Windows 10 or 11, 64-bit.

**Updating:** run the newer installer. Your tasks and settings are kept.

**Uninstalling:** use **Settings → Apps → Installed apps**. Your data is kept in case you reinstall. To remove it as well, delete `%AppData%\TaskTracker`.

## Using TaskTracker

On first launch, a short welcome asks for your name (required) and a profile picture (optional). It takes under a minute and never shows again.

The app has three screens: **Today** and **History** in the header, and **Account**, which opens from your name on the right.

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+Enter` | Save the task you are writing |
| `Ctrl+N` | Go to Today and start a new task |
| `Ctrl+1` / `Ctrl+2` / `Ctrl+3` | Open Today / History / Account |
| `←` `→` `↑` `↓` | Move between days in the History calendar |
| `Page Up` / `Page Down` | Previous / next month in History |
| `T` | Jump back to today in History |
| `Esc` | Close a popover or dialog |

### Your data

- Your tasks and settings live in one file: `%AppData%\TaskTracker\tasktracker.db`.
- **Account → Back up now** saves a complete copy anywhere you choose. Keep one somewhere safe, such as a network drive.
- **Account → Restore from backup** replaces your data with a backup, after asking. A copy of your current data is kept in the `backups` folder first.
- If the data file is ever damaged, TaskTracker offers to set it aside and start fresh. You can then restore a backup.

### Privacy and security

TaskTracker makes no network connections. It runs in a sandboxed window under a strict content security policy, and it validates every request between its window and its data. Your profile picture, if you add one, is stored only on your computer. The animal avatars are built into the app.

## Building from source

**Requirements:** Windows, [Node.js](https://nodejs.org/) 24 and npm 11.

```bash
git clone https://github.com/zyrellbaculi-LP/tasktracker.git
cd tasktracker
npm ci
npm run dev        # run the app with hot reload
```

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app in development mode |
| `npm test` | Runs the unit and component tests (Vitest) |
| `npm run e2e` | Builds the app and runs the end-to-end tests (Playwright) on a temporary data folder |
| `npm run lint` | Checks the code with ESLint |
| `npm run typecheck` | Type-checks the main process, the interface and the tests |
| `npm run dist` | Builds the installer into `dist/` |

### Technology

- [Electron](https://www.electronjs.org/), [React](https://react.dev/) and [TypeScript](https://www.typescriptlang.org/), built with [electron-vite](https://electron-vite.org/)
- [Tailwind CSS](https://tailwindcss.com/) and [Framer Motion](https://www.framer.com/motion/) for the interface
- [SQLite](https://www.sqlite.org/) through [better-sqlite3](https://github.com/WiseLibs/better-sqlite3), with [Zod](https://zod.dev/) validation
- [Vitest](https://vitest.dev/), [Testing Library](https://testing-library.com/) and [Playwright](https://playwright.dev/) for tests
- [electron-builder](https://www.electron.build/) for the Windows installer

### Project layout

```
src/
  main/        Electron main process: window, tray, database, exports, backup
  preload/     The narrow, typed bridge between the window and the main process
  renderer/    The React interface: Welcome, Today, History and Account screens, themes
  shared/      Types, IPC channels and week calculations used on both sides
tests/         Unit and component tests
e2e/           End-to-end tests against the built app
resources/     Icons, the animal avatars and installer scripts
docs/          Design plan, progress notes, mockups and README images
```

The full design and build plan is in [docs/PLAN.md](docs/PLAN.md), and the build history is in [docs/PROGRESS.md](docs/PROGRESS.md).

## License

Copyright © 2026 Brainwave BPO Inc. All rights reserved.

This software is proprietary. It may not be copied, modified or distributed without written permission from Brainwave BPO Inc.
