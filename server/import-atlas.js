// One-time import of the MongoDB Atlas export into SQLite.
// Usage (inside the container):  node import-atlas.js /import/atlas-export.json
// Safe to run more than once: rows already imported (same Atlas _id) are skipped.
import fs from 'node:fs';
import { db, DB_PATH } from './db.js';

const file = process.argv[2];
if (!file) {
  console.error('usage: node import-atlas.js <atlas-export.json>');
  process.exit(1);
}
const data = JSON.parse(fs.readFileSync(file, 'utf8'));

const costOf = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const insIng = db.prepare('INSERT OR IGNORE INTO ingredients (name, cost_per_gram, mongo_id) VALUES (?, ?, ?)');
const insCond = db.prepare('INSERT OR IGNORE INTO conditions (name, mongo_id) VALUES (?, ?)');

let ing = 0, cond = 0, noPrice = 0;
db.exec('BEGIN');
try {
  for (const d of data.Ingredients || []) {
    const name = String(d.name ?? '').trim();
    if (!name) continue;
    const cost = costOf(d.costPerGram);
    if (cost === null) noPrice++;
    ing += insIng.run(name, cost, String(d._id)).changes;
  }
  for (const d of data.Conditions || []) {
    const name = String(d.name ?? '').trim();
    if (!name) continue;
    cond += insCond.run(name, String(d._id)).changes;
  }
  db.exec('COMMIT');
} catch (e) {
  db.exec('ROLLBACK');
  throw e;
}

const total = (t) => db.prepare(`SELECT count(*) AS n FROM ${t}`).get().n;
console.log(`database: ${DB_PATH}`);
console.log(`imported ${ing} ingredients (${noPrice} without a price), ${cond} conditions`);
console.log(`now holds ${total('ingredients')} ingredients, ${total('conditions')} conditions`);
