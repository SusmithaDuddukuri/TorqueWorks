# TorqueWorks: Bike & Scooter Repair Network Platform

A single-page web app for running a network of two-wheeler repair workshops: appointments, job cards, diagnostics,
spare parts, customers and vehicles, billing, mechanics and training, quality and compliance, and growth.

**Stack:** React 19, TypeScript 7, Vite 8, React Router 8, Vitest 5. No UI or chart libraries; charts are custom SVG.

## Run it
```bash
npm install
npm run dev        # http://localhost:5173
# or
npm run build && npm run preview
```
Sign in with `admin@torqueworks.in` / `torqueworks`, or use a "Continue as" button on the login page.
The prebuilt `dist/` can be served with any static server (for example `npx serve dist`). It uses hash routing.
Opening index.html directly from disk will not work in most browsers.

## What is inside
* 8 domains, 120 modules, about 19 fields each, 110 seeded records per module (local demo data only).
* Per module: searchable, sortable, filterable list; column chooser; bulk status change and delete; CSV import/export;
  create, edit, duplicate, delete; detail page with alerts, activity, related records; kanban board with drag and drop;
  analytics with charts and rule checks; audit log; schema viewer.
* Command palette (Ctrl/Cmd+K), sidebar filter, breadcrumbs, light/dark theme, compact density, settings, mock login.
* Edits persist in the browser (localStorage). Settings has "Restore original demo data".

## Verify it
```bash
npm run typecheck   # 0 errors
npm test            # 2,880 unit tests
npm run build
npm run smoke       # real-browser test of ~980 pages and 8 flows (needs Chrome; set CHROME_PATH if needed)
npm run loc         # line counts
```

## Code layout
* `src/core/`: hand-written shell, UI kit, store, charts, generic pages.
* `src/modules/<slug>/`: generated per-module types, schema, validators, formatters, columns, filters, form, metrics,
  rules, docs, seed data and tests. Edit `tools/catalog.mjs` / `tools/generate.mjs` and run `npm run generate`.
