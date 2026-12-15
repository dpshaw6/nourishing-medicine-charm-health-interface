// Herbal formula calculator: JSON API plus the built web app, in one process.
//
// Saved formulas hold patient info (first name and last initial, condition,
// herbs). Unsaved work stays in the browser.
//
// There is no login here: the public hostname sits behind Cloudflare Access,
// and the host port is bound to 127.0.0.1 only.
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC_DIR = process.env.STATIC_DIR || path.join(__dirname, '..', 'web', 'dist');
const PORT = Number(process.env.PORT || 3001);

const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy':
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; " +
      "font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  });
  next();
});

// Writes must be JSON. A cross-site HTML form cannot send application/json,
// so this also blocks simple CSRF.
app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && !req.is('application/json')) {
    return res.status(415).json({ message: 'Content-Type must be application/json' });
  }
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '20kb' }));

// ---- validation helpers ----------------------------------------------------
const cleanName = (v) => (typeof v === 'string' ? v.trim() : '');
function parseCost(v) {
  if (v === null || v === undefined || v === '') return { ok: true, value: null };
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 10000) return { ok: false };
  return { ok: true, value: n };
}
function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// The web app identifies rows by a string `_id` (a leftover from MongoDB).
const ingredientOut = (r) => ({ _id: String(r.id), name: r.name, costPerGram: r.cost_per_gram });
const conditionOut = (r) => ({ _id: String(r.id), name: r.name });

// ---- ingredients -----------------------------------------------------------
app.get('/api/ingredients', (req, res) => {
  const rows = db.prepare('SELECT id, name, cost_per_gram FROM ingredients ORDER BY name COLLATE NOCASE').all();
  res.json(rows.map(ingredientOut));
});

app.post('/api/ingredients', (req, res) => {
  const name = cleanName(req.body?.name);
  const cost = parseCost(req.body?.costPerGram);
  if (!name || name.length > 200) return res.status(400).json({ message: 'Name is required (200 characters max).' });
  if (!cost.ok) return res.status(400).json({ message: 'Cost per gram must be a number of 0 or more.' });
  const r = db.prepare('INSERT INTO ingredients (name, cost_per_gram) VALUES (?, ?)').run(name, cost.value);
  const row = db.prepare('SELECT id, name, cost_per_gram FROM ingredients WHERE id = ?').get(r.lastInsertRowid);
  res.status(201).json(ingredientOut(row));
});

app.put('/api/ingredients/:id', (req, res) => {
  const id = parseId(req.params.id);
  const name = cleanName(req.body?.name);
  const cost = parseCost(req.body?.costPerGram);
  if (!id) return res.status(404).json({ message: 'Ingredient not found.' });
  if (!name || name.length > 200) return res.status(400).json({ message: 'Name is required (200 characters max).' });
  if (!cost.ok) return res.status(400).json({ message: 'Cost per gram must be a number of 0 or more.' });
  const r = db
    .prepare("UPDATE ingredients SET name = ?, cost_per_gram = ?, updated_at = datetime('now') WHERE id = ?")
    .run(name, cost.value, id);
  if (r.changes === 0) return res.status(404).json({ message: 'Ingredient not found.' });
  res.json(ingredientOut(db.prepare('SELECT id, name, cost_per_gram FROM ingredients WHERE id = ?').get(id)));
});

app.delete('/api/ingredients/:id', (req, res) => {
  const id = parseId(req.params.id);
  const r = id ? db.prepare('DELETE FROM ingredients WHERE id = ?').run(id) : { changes: 0 };
  if (r.changes === 0) return res.status(404).json({ message: 'Ingredient not found.' });
  res.json({ message: 'Ingredient deleted' });
});

// ---- saved formulas ----------------------------------------------------------
const shortText = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
function num(v, { min = 0, max = 1e6 } = {}) {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

// Returns { value } or { error }.
function parseFormula(b) {
  if (!b || typeof b !== 'object') return { error: 'Missing formula.' };
  const massPerDay = num(b.massPerDay);
  const numDays = num(b.numDays, { max: 3650 });
  if (massPerDay === null || numDays === null) return { error: 'Mass/day and number of days must be numbers of 0 or more.' };
  if (!['relative', 'absolute'].includes(b.amountType)) return { error: 'Unknown amount type.' };
  if (!Array.isArray(b.rows) || b.rows.length > 100) return { error: 'A formula can have up to 100 ingredients.' };
  const rows = [];
  for (const r of b.rows) {
    if (!r || typeof r !== 'object') return { error: 'Bad ingredient row.' };
    const rel = num(r.relativeAmount), abs = num(r.inputAbsoluteAmount), markup = num(r.markup, { max: 1000 });
    if (rel === null || abs === null || markup === null) return { error: 'Ingredient amounts and markup must be numbers of 0 or more.' };
    rows.push({
      ingredientId: shortText(String(r.ingredientId ?? ''), 20),
      ingredientName: shortText(r.ingredientName),
      relativeAmount: rel,
      inputAbsoluteAmount: abs,
      markup,
      overrideMarkup: r.overrideMarkup === true,
    });
  }
  const value = {
    patientName: shortText(b.patientName),
    condition: shortText(b.condition),
    formulaName: shortText(b.formulaName),
    dosage: shortText(b.dosage, 500),
    massPerDay, numDays, amountType: b.amountType, rows,
  };
  if (!value.patientName && !value.formulaName) return { error: 'Enter a patient name or a formula name before saving.' };
  return { value };
}

const formulaSummary = (r) => ({
  id: String(r.id), patientName: r.patient_name, condition: r.condition, formulaName: r.formula_name,
  ingredientCount: JSON.parse(r.rows_json).length, createdAt: r.created_at.replace(' ', 'T') + 'Z', updatedAt: r.updated_at.replace(' ', 'T') + 'Z',
});
const formulaOut = (r) => ({
  ...formulaSummary(r), dosage: r.dosage, massPerDay: r.mass_per_day, numDays: r.num_days,
  amountType: r.amount_type, rows: JSON.parse(r.rows_json),
});

app.get('/api/formulas', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  const like = `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
  const rows = db.prepare(`
    SELECT * FROM formulas
    WHERE ? = '' OR patient_name LIKE ? ESCAPE '\\' OR formula_name LIKE ? ESCAPE '\\' OR condition LIKE ? ESCAPE '\\'
    ORDER BY updated_at DESC, id DESC LIMIT 300`).all(q, like, like, like);
  res.json(rows.map(formulaSummary));
});

app.get('/api/formulas/:id', (req, res) => {
  const id = parseId(req.params.id);
  const row = id && db.prepare('SELECT * FROM formulas WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ message: 'Formula not found.' });
  res.json(formulaOut(row));
});

app.post('/api/formulas', (req, res) => {
  const { value: f, error } = parseFormula(req.body);
  if (error) return res.status(400).json({ message: error });
  const r = db.prepare(`
    INSERT INTO formulas (patient_name, condition, formula_name, dosage, mass_per_day, num_days, amount_type, rows_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(f.patientName, f.condition, f.formulaName, f.dosage, f.massPerDay, f.numDays, f.amountType, JSON.stringify(f.rows));
  res.status(201).json(formulaOut(db.prepare('SELECT * FROM formulas WHERE id = ?').get(r.lastInsertRowid)));
});

app.put('/api/formulas/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ message: 'Formula not found.' });
  const { value: f, error } = parseFormula(req.body);
  if (error) return res.status(400).json({ message: error });
  const r = db.prepare(`
    UPDATE formulas SET patient_name = ?, condition = ?, formula_name = ?, dosage = ?, mass_per_day = ?,
      num_days = ?, amount_type = ?, rows_json = ?, updated_at = datetime('now')
    WHERE id = ?`)
    .run(f.patientName, f.condition, f.formulaName, f.dosage, f.massPerDay, f.numDays, f.amountType, JSON.stringify(f.rows), id);
  if (r.changes === 0) return res.status(404).json({ message: 'Formula not found.' });
  res.json(formulaOut(db.prepare('SELECT * FROM formulas WHERE id = ?').get(id)));
});

app.delete('/api/formulas/:id', (req, res) => {
  const id = parseId(req.params.id);
  const r = id ? db.prepare('DELETE FROM formulas WHERE id = ?').run(id) : { changes: 0 };
  if (r.changes === 0) return res.status(404).json({ message: 'Formula not found.' });
  res.json({ message: 'Formula deleted' });
});

// ---- conditions (kept from the old API; the current screen uses free text) --
app.get('/api/conditions', (req, res) => {
  res.json(db.prepare('SELECT id, name FROM conditions ORDER BY name COLLATE NOCASE').all().map(conditionOut));
});

app.post('/api/conditions', (req, res) => {
  const name = cleanName(req.body?.name);
  if (!name || name.length > 200) return res.status(400).json({ message: 'Name is required (200 characters max).' });
  const r = db.prepare('INSERT INTO conditions (name) VALUES (?)').run(name);
  res.status(201).json(conditionOut(db.prepare('SELECT id, name FROM conditions WHERE id = ?').get(r.lastInsertRowid)));
});

app.put('/api/conditions/:id', (req, res) => {
  const id = parseId(req.params.id);
  const name = cleanName(req.body?.name);
  if (!id) return res.status(404).json({ message: 'Condition not found.' });
  if (!name || name.length > 200) return res.status(400).json({ message: 'Name is required (200 characters max).' });
  const r = db.prepare("UPDATE conditions SET name = ?, updated_at = datetime('now') WHERE id = ?").run(name, id);
  if (r.changes === 0) return res.status(404).json({ message: 'Condition not found.' });
  res.json(conditionOut(db.prepare('SELECT id, name FROM conditions WHERE id = ?').get(id)));
});

app.delete('/api/conditions/:id', (req, res) => {
  const id = parseId(req.params.id);
  const r = id ? db.prepare('DELETE FROM conditions WHERE id = ?').run(id) : { changes: 0 };
  if (r.changes === 0) return res.status(404).json({ message: 'Condition not found.' });
  res.json({ message: 'Condition deleted' });
});

app.get('/healthz', (req, res) => {
  db.prepare('SELECT 1').get();
  res.type('text').send('ok');
});

app.use('/api', (req, res) => res.status(404).json({ message: 'Not found' }));

// ---- web app ---------------------------------------------------------------
app.use(express.static(STATIC_DIR, { index: 'index.html', dotfiles: 'deny', maxAge: '1h' }));
app.get('/{*splat}', (req, res) => res.sendFile(path.join(STATIC_DIR, 'index.html')));

// Malformed JSON and other errors: never leak stack traces.
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? 'Server error' : 'Bad request' });
});

const server = app.listen(PORT, () => console.log(`herbal-calculator listening on ${PORT}`));
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => server.close(() => { db.close(); process.exit(0); }));
}
