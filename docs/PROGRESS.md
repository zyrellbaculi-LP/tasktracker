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
| 8 Theme decoration and motion polish | — | next |
| 9 Tray, startup and packaging | — | not started |
| 10 Tests and hardening | — | not started |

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

## Next: Phase 8

Phase 8 covers KyotoPetals, SynthGrid, the glow utilities, the splash screen, the motion table and reduced motion. See PLAN.md §12.

The test-only `TASKTRACKER_EXPORT_DIR` hook is not built yet. It belongs to Phase 10, with the Playwright smoke test.
