# TaskTracker build progress

The build follows [PLAN.md](PLAN.md) §12, one branch per phase. Each branch is cut from the one before it, so the newest branch contains everything.

| Phase | Branch | State |
|---|---|---|
| 1 Scaffold | `phase-1-scaffold` | done |
| 2 Data layer | `phase-2-data` | done |
| 3 Theme, header, tabs | `phase-3-theme` | done |
| 4 Today screen | `phase-4-today` | done |
| 5 History calendar | `phase-5-history` | done |
| 6 Account and settings | `phase-6-account` | done |
| 7 Data tools (Excel, PDF, backup, restore) | `phase-7-data` | done |
| 8 Theme decoration and motion polish | `phase-8-polish` | done |
| 9 Tray, startup and packaging | `phase-9-packaging` | done |
| 10 Tests and hardening | `phase-10-hardening` | done |

## Phase 7 in brief

- **Week export to Excel (.xlsx), from History:** a week sheet with a bold, frozen header and sized columns, plus a Summary sheet.
- **Export all (.xlsx), from Account:** an "All tasks" sheet and a "By month" sheet.
- **PDF report, from History:** printed to A4 from a hidden window that runs no scripts, under a strict CSP. Everything the user typed is escaped.
- **Backup:** writes one standalone `.db` file.
- **Restore:**
  1. Checks the file (integrity, tables, version).
  2. Asks for confirmation, showing how many tasks the backup holds.
  3. Keeps a safety copy in `<data>\backups\`.
  4. Swaps the files without replaying WAL, then reloads the window.
- **Checks passed:**
  - tests, lint, typecheck and build;
  - in the built app: the exported files read back correctly, the PDF was inspected, and a backup restored into a fresh, empty data folder.

## Decisions to know about

- `write-excel-file` is used instead of `exceljs`, because exceljs has open security advisories.
- `npm audit` still lists 4 moderate advisories, all from `minimatch` inside `archiver`. The app never runs that code.
- Vitest sometimes fails with "failed to find the runner" for 10–20 minutes. Re-running fixes it, and the cause is still unknown. The Vitest config already sets `fsModuleCache: false`.
- Deferred minor issues:
  - the window opens at 1282×802 instead of 1280×800;
  - the date field in the edit dialog uses the system's date format.

## Phase 8 in brief

- **Kyoto:** blossoms and falling petals.
- **Synthwave:** a perspective grid, plus neon, gold and glow styling.
- **Launch:** a splash, then the panels slide in and the cards stagger.
- **Reduced motion:** turns all of these off. It follows the Windows setting or Settings → Animations.

## Phase 9 in brief

- **Tray:** the menu has Open TaskTracker, Log a task… and Quit. A left-click on the icon opens the window.
- **Closing the window:** hides it to the tray when "Minimise to tray on close" is on.
- **One copy at a time:** a second launch brings the existing window forward.
- **Launch at startup:** starts hidden in the tray, using the `--hidden` argument.
- **Icons:** `npm run icons` generates them from `resources/icon.svg`.
- **Installer:** `npm run dist` builds `dist/TaskTracker-Setup-<version>.exe`. It installs per user with no admin rights, and it is unsigned, so SmartScreen warns on first run.
- **Uninstall:** removes the startup entry and keeps `%APPDATA%\TaskTracker`.

## Phase 10 in brief

All phases are done. `npm run e2e` builds the app and runs Playwright against it. Each run uses a fresh temporary data folder, so real data is never touched.

- **Smoke test:** logs a task, sees it on Today, finds it in History's day popover, then exports the week to .xlsx and PDF.
- **Performance:** with 500 tasks in one month, the month draws in about 45–60 ms and the busiest day's popover opens in about 40 ms. The test fails above 250 ms.
- **CSP and sandbox:**
  - the built page carries exactly the production policy, and the app causes no violations;
  - injected inline scripts, remote fetches and remote images are refused;
  - the renderer has no `require` or `process`, and cannot open windows or navigate away.
- **Test-only hooks** (`src/main/testHooks.ts`): `TASKTRACKER_EXPORT_DIR` skips the save dialog and `TASKTRACKER_USER_DATA` moves the data folder. The installed app ignores both, and both must be absolute paths.

## Still open

- Nothing is pushed: the repository has no GitHub remote yet.
- The installer is unsigned.
