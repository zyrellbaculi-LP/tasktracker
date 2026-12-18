/**
 * SQLite database (PLAN section 5): WAL mode, schema version in PRAGMA user_version,
 * migrations run in order on open. Main process only.
 */
import Database from 'better-sqlite3'

/** Each entry upgrades the schema by one version; index 0 takes it from 0 to 1. */
const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE tasks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    task_name   TEXT    NOT NULL CHECK (length(trim(task_name)) BETWEEN 1 AND 200),
    type        TEXT    NOT NULL CHECK (type IN ('course','assignment')),
    title       TEXT    NOT NULL DEFAULT '' CHECK (length(title) <= 200),
    notes       TEXT    NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
    date        TEXT    NOT NULL,
    time        TEXT    NOT NULL,
    week_key    TEXT    NOT NULL,
    created_at  TEXT    NOT NULL,
    updated_at  TEXT    NOT NULL,
    deleted_at  TEXT
  );
  CREATE INDEX idx_tasks_date ON tasks(date) WHERE deleted_at IS NULL;
  CREATE INDEX idx_tasks_week ON tasks(week_key) WHERE deleted_at IS NULL;

  CREATE TABLE settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  // 2: first-run onboarding (Phase 11, section 3.2). Settings values are JSON text.
  `
  -- An old photo avatar (a bare data URL string) becomes { kind: 'image', dataUrl }.
  UPDATE settings
     SET value = json_object('kind', 'image', 'dataUrl', json_extract(value, '$'))
   WHERE key = 'profile.avatar' AND json_valid(value) AND json_type(value) = 'text';

  -- The old default name with no tasks means nobody set it up: show onboarding.
  DELETE FROM settings
   WHERE key = 'profile.username' AND value = '"User"'
     AND NOT EXISTS (SELECT 1 FROM tasks WHERE deleted_at IS NULL);

  -- An install with tasks that never changed the name was using "User": keep it.
  INSERT INTO settings (key, value)
  SELECT 'profile.username', '"User"'
   WHERE EXISTS (SELECT 1 FROM tasks WHERE deleted_at IS NULL)
     AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'profile.username');

  -- Anyone with a name has already been through setup.
  INSERT INTO settings (key, value)
  SELECT 'onboarding.completedAt', json_quote(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
   WHERE EXISTS (
     SELECT 1 FROM settings
      WHERE key = 'profile.username' AND json_valid(value) AND json_type(value) = 'text'
        AND length(trim(json_extract(value, '$'))) > 0
   )
  ON CONFLICT(key) DO NOTHING;
  `
]

export const SCHEMA_VERSION = MIGRATIONS.length

/** Brings the schema up to SCHEMA_VERSION. Refuses a database from a newer app version. */
export function migrate(db: Database.Database): void {
  const current = db.pragma('user_version', { simple: true }) as number
  if (current > SCHEMA_VERSION) {
    throw new Error(
      `This data file was made by a newer version of TaskTracker (schema ${current}, this app understands ${SCHEMA_VERSION}).`
    )
  }
  MIGRATIONS.slice(current).forEach((sql, i) => {
    db.transaction(() => {
      db.exec(sql)
      db.pragma(`user_version = ${current + i + 1}`)
    })()
  })
}

/** Opens (or creates) the database file and migrates it. Pass ':memory:' in tests. */
export function openDatabase(file: string): Database.Database {
  const db = new Database(file)
  try {
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    db.pragma('busy_timeout = 3000')
    migrate(db)
    return db
  } catch (error) {
    db.close()
    throw error
  }
}
