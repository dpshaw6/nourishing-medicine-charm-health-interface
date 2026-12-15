// SQLite storage, using Node's built-in node:sqlite (no native add-ons to build).
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || '/data/herbal-calculator.db';

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS ingredients (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    name           TEXT    NOT NULL,
    cost_per_gram  REAL,                      -- NULL means "no price set yet"
    mongo_id       TEXT    UNIQUE,            -- original Atlas _id, for imported rows
    created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at     TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- Saved formulas. These DO hold patient info (Elie uses first name and last
  -- initial). Daniel decided 2026-12-14 that the normal weekly Drive backup
  -- (unencrypted) is acceptable for this.
  CREATE TABLE IF NOT EXISTS formulas (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_name  TEXT    NOT NULL DEFAULT '',
    condition     TEXT    NOT NULL DEFAULT '',
    formula_name  TEXT    NOT NULL DEFAULT '',
    dosage        TEXT    NOT NULL DEFAULT '',
    mass_per_day  REAL    NOT NULL,
    num_days      REAL    NOT NULL,
    amount_type   TEXT    NOT NULL CHECK (amount_type IN ('relative', 'absolute')),
    rows_json     TEXT    NOT NULL,           -- [{ingredientId, ingredientName, relativeAmount, inputAbsoluteAmount, markup, overrideMarkup}]
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS formulas_updated ON formulas (updated_at DESC);

  CREATE TABLE IF NOT EXISTS conditions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    mongo_id    TEXT    UNIQUE,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`);

export { DB_PATH };
