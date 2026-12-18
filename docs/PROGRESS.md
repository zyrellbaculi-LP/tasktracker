# TaskTracker build progress

The build followed [PLAN.md](PLAN.md) §12, one commit per phase, all on `main`. Every phase is done.

| Phase | Commit |
|---|---|
| 1 Scaffold | `d78fb6e` |
| 2 Data layer | `b668e5d` |
| 3 Theme, header, tabs | `f84145b` |
| 4 Today screen | `1137478` |
| 5 History calendar | `9e1594b` |
| 6 Account and settings | `6e0efe2` |
| 7 Data tools (Excel, PDF, backup, restore) | `3128d55` |
| 8 Theme decoration and motion polish | `2bef745` |
| 9 Tray, startup and packaging | `d3fe5cc` |
| 10 Tests and hardening | `aebd780` |
| 11 First-run welcome and profile setup | `9a309da` |

`178fd64` (between phases 8 and 9) and `7e11a33` (after phase 11) only update this file. Run `git show <commit>` to see a phase's changes.

## Releases

Both are on [GitHub Releases](https://github.com/zyrellbaculi-LP/tasktracker/releases), each with a Windows installer (64-bit NSIS, unsigned).

| Version | Tag commit | Contents | Installer SHA-256 |
|---|---|---|---|
| 0.2.0 (latest) | `77ee843` | Phases 1–11: adds the first-run welcome and profile pictures | `d4a28e912cfbda498ba897fc3b58399cdad87b014f5794e0f571c41b64312ac9` |
| 0.1.0 | `de028f2` | Phases 1–10, with the review fixes and the README | `e99961efde1b549ffb53058ae8c16d1b39766621f4c2fcf61181e64ecacba44f` |

Before 0.2.0 was published, the installed app was started on a throwaway data folder: it opened on Welcome and the animal artwork loaded. Upgrading from 0.1.0 keeps tasks and settings; anyone with a saved name skips Welcome.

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
- Vitest used to fail with "failed to find the runner" now and then. The cause: on Windows, a working folder spelled `c:\…` (lowercase drive, as VS Code opens it) loads two copies of Vitest. `npm test` now goes through `scripts/vitest.mjs`, which starts Vitest from the uppercase path.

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

## After the final review

A fresh review of all ten phases found nothing critical. Fixed from it:
- **Tab keys:** the header tabs move with the arrow keys, Home and End.
- **Draft kept:** a half-typed task in Log a task survives switching to History or Account.
- **Delete from the edit dialog:** past tasks can now be deleted from History, with Undo.
- **No default menu:** reload, zoom and DevTools shortcuts no longer ship.

The review's minor findings are fixed too:
- **Restore:**
  - a live database file is restored together with its `-wal` changes (this used to be refused);
  - if the final swap fails, the old data is simply reopened, so the app keeps working;
  - afterwards, the restored settings decide the Windows startup entry.
- **Damaged data at startup:** TaskTracker offers to start fresh. The damaged file is kept beside the new one under a dated name, and a backup can then be restored from Account.
- **Midnight:** a task saved just after midnight shows on the new day at once.
- **Keyboard focus:**
  - after a delete on Today, focus moves to the next card;
  - in History, PageUp, PageDown and T keep focus on a day;
  - after an edit or delete, focus stays in the day popover;
  - the toast doesn't close while it has keyboard focus.
- **Smaller fixes:**
  - the installed app ignores `ELECTRON_RENDERER_URL`;
  - updates keep the startup entry (`${isUpdated}` in installer.nsh);
  - three package versions are pinned;
  - the title box only references its list while the list is open.

The small items left from earlier phases are fixed too:
- **Window size:** it opens with a 1280×800 page. At 125% display scaling it used to come out at 1281×802; it is now placed on whole pixels.
- **Edit dialog date:** it reads like the rest of the app ("Thu 17 Dec 2026"). The native digits only show while you edit the date.
- **Installer:** no longer ships Electron's unused `default_app.asar`.
- **Tray icon:** Windows gives it a real slot in the notification area. With the taskbar set to auto-hide it could not be seen in a screenshot.

Also changed on request: the Account tab is gone. The avatar pill opens Account, and Ctrl+3 still works.

## Phase 11 in brief

Built to [PHASE-11-ONBOARDING.md](PHASE-11-ONBOARDING.md), matching mockups `08`–`10`.

- **Welcome flow:** username (required, 1–40 characters, control characters stripped) → profile picture (optional) → all set → Today. While it shows there's no header, no tabs, no shortcuts, and the tray's "Log a task…" is disabled. A `--hidden` start still shows the window until setup is done.
- **Avatars:** a profile picture is now an animal (cat, shiba, panda, fox, bunny), a 256px PNG photo, or nothing (the initial). One `Avatar` component draws it in the header, Account and Welcome; the PDF report shows "Prepared by" with the name and picture.
- **Account:** the camera button opens a "Change picture" popover with the same six-tile picker and Remove picture.
- **Upload photo:** a native file dialog (PNG, JPG or WebP up to 10 MB) in the main process, then the round crop.
- **Migration v2:** an old photo becomes the new image form; a saved name marks setup as done; the old default "User" with no tasks counts as unset.
- **Decisions:**
  - The artwork stays as the original SVG files in `resources/avatars`, bundled by Vite (inlined as data URLs), rather than copied into components.
  - The profile is saved on reaching Step 3, and again on Start tracking, so closing the app on Step 3 keeps it.
  - An install with tasks but no saved name was using the old default, so the migration saves "User" for it and it skips Welcome.

## Still open

- The installer is unsigned.
