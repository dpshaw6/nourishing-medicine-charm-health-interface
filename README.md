# Herbal Medicine Formula Calculator

A web app for building custom herbal formulas for the Nourishing Medicine
Clinic. Pick ingredients and their relative amounts, and it scales them to the
total mass you need, works out provider and patient cost, and copies a
ready-to-paste formula (patient, date, condition, dosage, duration, amounts and
percentages) to the clipboard.

Live at **https://herbs.nourishingmedicine.com**, behind Cloudflare Access.

The original version (Create React App frontend, Express API, MongoDB Atlas)
is preserved on the `legacy-atlas-mongodb` branch.

## Features

- Scale ingredient ratios to a total mass (mass per day x number of days),
  or enter absolute grams directly
- Provider and patient cost per ingredient and in total, with a default 3x
  markup that can be overridden per ingredient
- Add and edit ingredients and their cost per gram
- Copy Formula: puts the finished formula on the clipboard as tab-separated
  text, ready to paste into a chart

## Privacy

Patient names and conditions are typed into the page and copied to the
clipboard. They are **never sent to or stored on the server**. The only data
the server stores is the ingredient list (name and cost per gram) and a list
of condition names.

## How it is built

```
web/      React 19 + Vite frontend (styled to match nourishingmedicine.com)
server/   Express 5 API + static host, SQLite via Node's built-in node:sqlite
Dockerfile, docker-compose.yml
```

One container, `herbal-calculator`, listens on port 3001. Its data lives in a
SQLite file at `/data/herbal-calculator.db` in the `herbal-db` volume (named
`nourishingmedicine-herbal-calculator_herbal-db` by Compose).

### API

| Method | Path | Body |
|---|---|---|
| GET | /api/ingredients | |
| POST | /api/ingredients | `{ "name": "...", "costPerGram": 0.22 }` |
| PUT | /api/ingredients/:id | same as POST |
| DELETE | /api/ingredients/:id | |
| GET, POST, PUT, DELETE | /api/conditions[/:id] | `{ "name": "..." }` |
| GET | /healthz | |

Writes must be `Content-Type: application/json`. There is no login in the app
itself: access control is Cloudflare Access, and the host port is bound to
127.0.0.1 only. Do not expose the port any other way.

## Running it

On FernHill-Server:

```
cd ~/sites/nourishingmedicine-herbal-calculator
docker compose up -d --build
curl -s http://127.0.0.1:8095/healthz     # ok
```

For local development (Node 24+):

```
cd server && npm install && DB_PATH=./dev.db node server.js     # API on :3001
cd web && npm install && npm run dev                            # app on :5173, proxies /api
```

## Importing from MongoDB Atlas (one time, done 2026-12-11)

`server/import-atlas.js` loads a JSON export of the Atlas `Ingredients` and
`Conditions` collections. It skips rows it has already imported (matched on the
original Atlas `_id`), so running it twice is harmless.

```
docker cp atlas-export.json herbal-calculator:/tmp/atlas-export.json
docker exec herbal-calculator node import-atlas.js /tmp/atlas-export.json
```

## Ideas for later

- Save formulas (with or without patient names) and keep a formula history
- A page to manage the ingredient list, including deleting ingredients
- Reports: formula usage, popular ingredients, cost analysis
- Allergen and contraindication notes per ingredient
