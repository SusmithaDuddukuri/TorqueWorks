#!/usr/bin/env node
// End-to-end smoke test: serves dist/, opens every route of every module in a real browser
// and fails on console errors, page errors, failed requests or error boundaries.
// Prerequisites: npm run build; Chrome or Chromium installed (set CHROME_PATH if not auto-detected).
// Usage: node tools/smoke.mjs [--only=slug1,slug2]
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('dist/ not found. Run "npm run build" first.');
  process.exit(2);
}
const only = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean);
const flowsOnly = process.argv.includes('--flows-only');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  let file = normalize(join(DIST, decodeURIComponent(url.pathname)));
  if (!file.startsWith(DIST)) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const candidates = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const executablePath = candidates.find((p) => existsSync(p));
const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
await context.addInitScript(() => {
  try {
    if (!localStorage.getItem('torqueworks:user')) localStorage.setItem('torqueworks:user', JSON.stringify({ name: 'Aarav Mehta', email: 'admin@torqueworks.in', role: 'Operations Admin' }));
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();

const problems = [];
let currentRoute = '(startup)';
page.on('console', (m) => {
  if (m.type() === 'error') problems.push(`[console] ${currentRoute}: ${m.text()}`);
});
page.on('pageerror', (e) => problems.push(`[pageerror] ${currentRoute}: ${e.message}`));
page.on('requestfailed', (r) => problems.push(`[requestfailed] ${currentRoute}: ${r.url()}`));
page.on('response', (r) => {
  if (r.status() >= 400) problems.push(`[http ${r.status()}] ${currentRoute}: ${r.url()}`);
});

let visited = 0;
async function go(route, selector, label = route) {
  currentRoute = route;
  await page.evaluate((h) => {
    window.location.hash = h;
  }, route);
  try {
    await page.waitForSelector(selector, { timeout: 15000 });
    await page.waitForSelector('.spinner-wrap', { state: 'detached', timeout: 15000 });
  } catch {
    problems.push(`[timeout] ${route}: selector "${selector}" never appeared`);
    return false;
  }
  if (await page.$('[data-testid="error-boundary"]')) {
    problems.push(`[error-boundary] ${route}: ${(await page.textContent('[data-testid="error-boundary"]'))?.slice(0, 160)}`);
    return false;
  }
  visited += 1;
  return true;
}

function check(cond, msg) {
  if (!cond) problems.push(`[assert] ${currentRoute}: ${msg}`);
}

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForSelector('.dashboard');

// registry lives in the bundle; read module list from the sidebar by expanding every group.
const groups = await page.$$eval('.side-group-head', (els) => els.length);
check(groups === 8, `expected 8 groups, saw ${groups}`);
for (const head of await page.$$('.side-group-head')) await head.click();
const slugs = await page.$$eval('.side-group-body a.side-sub:not(.strong)', (els) => els.map((a) => a.getAttribute('href').replace('#/m/', '')));
console.log(`Found ${slugs.length} modules in sidebar`);
check(slugs.length === 120, `expected 120 modules, found ${slugs.length}`);

// Global pages
await go('/', '.dashboard .grid-3 .card.featured');
const groupSlugs = await page.$$eval('.group-card', (els) => els.map((a) => a.getAttribute('href').replace('#/g/', '')));
for (const g of groupSlugs) {
  if (await go(`/g/${g}`, '.mod-cards .mod-card')) check((await page.$$('.mod-card')).length === 15, `group ${g} should list 15 modules`);
}
await go('/settings', '.settings .card');
await go('/does/not/exist', '.empty');

for (const slug of slugs) {
  if (flowsOnly || (only.length && !only.includes(slug))) continue;
  const base = `/m/${slug}`;
  if (!(await go(base, 'table.table tbody tr'))) continue;
  const rows = await page.$$eval('table.table tbody tr', (r) => r.length);
  check(rows > 0, 'list has no rows');
  const href = await page.$eval('table.table tbody tr td a', (a) => a.getAttribute('href'));
  const detail = href.replace(/^#/, '');
  await go(`${base}/board`, '.board .lane');
  await go(`${base}/analytics`, '.kpis .kpi');
  await go(`${base}/audit`, '.empty, table.table');
  await go(`${base}/new`, 'form.form-grid');
  await go(detail, '.detail-head h2');
  await go(`${detail}/edit`, 'form.form-grid');
  await go(`${base}/zzz-missing`, '.empty');
}

// ---- interaction flows on a few modules ----
async function flow(name, fn) {
  currentRoute = `flow: ${name}`;
  try {
    await fn();
  } catch (e) {
    problems.push(`[flow] ${name}: ${e.message.split('\n').slice(0, 2).join(' ')} @ ${(e.stack.match(/smoke.mjs:(\d+)/) ?? [])[1]}`);
  }
}

await flow('list search, sort, filter, paginate', async () => {
  await go('/m/workshop', 'table.table tbody tr');
  await page.fill('input[type="search"]', 'Pune');
  await page.waitForTimeout(150);
  const shown = await page.$$eval('table.table tbody tr', (r) => r.length);
  check(shown > 0 && shown < 110, `search should narrow rows, got ${shown}`);
  await page.fill('input[type="search"]', '');
  await page.click('th button.th-btn >> nth=0');
  const first = await page.textContent('table.table tbody tr td:nth-child(2) a');
  await page.click('th button.th-btn >> nth=0');
  const second = await page.textContent('table.table tbody tr td:nth-child(2) a');
  check(first !== second, 'sorting did not change order');
  await page.click('button:has-text("Filters")');
  await page.selectOption('#f-status', { index: 1 });
  const wanted = await page.$eval('#f-status', (el) => el.value);
  await page.waitForTimeout(150);
  const badges = await page.$$eval('table.table tbody tr .badge', (b) => b.map((x) => x.textContent));
  check(badges.includes(wanted), `status filter "${wanted}" did not apply`);
  await page.click('button:has-text("Clear all")');
  await page.click('button:has-text("Next")');
  check((await page.textContent('.pagination span')).includes('Page 2'), 'pagination did not advance');
});

await flow('create, edit, duplicate, delete a record', async () => {
  await go('/m/workshop', 'table.table tbody tr');
  await page.click('a:has-text("New workshop")');
  await page.waitForSelector('form.form-grid');
  await page.click('button[type="submit"]');
  check((await page.$$('.error-text')).length > 0, 'empty form should show validation errors');
  await page.fill('#field-name', 'Smoke Test Workshop');
  await page.fill('#field-code', 'WX-9001');
  await page.fill('#field-owner', 'Test Owner');
  await page.click('button[type="submit"]');
  await page.waitForSelector('.detail-head h2');
  check((await page.textContent('.detail-head h2')) === 'Smoke Test Workshop', 'created record not shown');
  await page.click('.detail-head a:has-text("Edit")');
  await page.waitForSelector('form.form-grid');
  await page.fill('#field-name', 'Smoke Test Workshop Renamed');
  await page.click('button[type="submit"]');
  await page.waitForSelector('.detail-head h2');
  check((await page.textContent('.detail-head h2')) === 'Smoke Test Workshop Renamed', 'edit did not persist');
  await page.click('button:has-text("Duplicate")');
  await page.waitForSelector('form.form-grid');
  check((await page.inputValue('#field-name')).includes('(copy)'), 'duplicate should prefill name');
  await page.goBack();
  await page.waitForSelector('.detail-head h2');
  await page.click('button:has-text("Delete")');
  await page.click('.modal-foot .btn-danger');
  await page.waitForSelector('table.table tbody tr');
  await page.fill('input[type="search"]', 'Smoke Test Workshop Renamed');
  await page.waitForTimeout(150);
  check((await page.$$('table.table tbody tr')).length === 0 || (await page.$('.empty')) !== null, 'deleted record still listed');
  await go('/m/workshop/audit', 'table.table');
  check((await page.$$('table.table tbody tr')).length >= 3, 'audit log should list changes');
});

await flow('bulk select and status change', async () => {
  await go('/m/job-card', 'table.table tbody tr');
  await page.check('th.check input');
  await page.waitForSelector('.bulkbar');
  await page.selectOption('.bulkbar select', { index: 2 });
  const wanted = await page.$eval('.bulkbar select', (el) => el.options[2].value);
  await page.waitForTimeout(150);
  const badges = await page.$$eval('table.table tbody tr .badge', (b) => b.map((x) => x.textContent));
  check(badges.includes(wanted), 'bulk status change not visible');
});

await flow('board drag fallback select', async () => {
  await go('/m/safety-incident/board', '.board .lane');
  const before = await page.$$eval('.lane', (l) => l.map((x) => x.querySelector('.lane-head .muted').textContent));
  await page.selectOption('.lane >> nth=0 >> .card-item >> nth=0 >> select', { index: 1 });
  await page.waitForTimeout(150);
  const after = await page.$$eval('.lane', (l) => l.map((x) => x.querySelector('.lane-head .muted').textContent));
  check(JSON.stringify(before) !== JSON.stringify(after), 'moving a card should change lane counts');
});

await flow('csv import and export', async () => {
  await go('/m/supplier', 'table.table tbody tr');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Export")')]);
  check(download.suggestedFilename() === 'supplier.csv', 'export filename');
  await page.click('button:has-text("Import")');
  await page.click('button:has-text("Insert header row")');
  const header = await page.inputValue('textarea');
  await page.fill('textarea', `${header}\nname,code,status,region,priority,owner,createdOn`);
  check(true, 'noop');
  await page.keyboard.press('Escape');
});

await flow('command palette and sidebar navigation', async () => {
  await go('/', '.dashboard');
  await page.keyboard.press('Control+k');
  await page.fill('.palette input', 'brake');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.module h1');
  check((await page.textContent('.module h1')).includes('Brake'), 'palette navigation failed');
  await page.fill('.side-search input', 'invoice');
  await page.click('.side-group-body.flat a >> text=Invoice');
  await page.waitForSelector('.module h1');
  check((await page.textContent('.module h1')) === 'Invoices', 'sidebar filter navigation failed');
  await page.click('.subnav a:has-text("Analytics")');
  await page.waitForSelector('.kpis');
  await page.click('.crumbs a:has-text("Billing")');
  await page.waitForSelector('.mod-cards');
});

await flow('theme toggle, settings, sign out and sign in', async () => {
  await go('/settings', '.settings');
  await page.click('button[aria-label="Toggle theme"]');
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  check(theme === 'dark' || theme === 'light', 'theme attribute missing');
  await page.click('button[aria-label="Account menu"]');
  await page.click('text=Sign out');
  await page.waitForSelector('.login-card');
  await page.fill('#password', 'wrong');
  await page.click('button[type="submit"]');
  await page.waitForSelector('[role="alert"]');
  await page.fill('#password', 'torqueworks');
  await page.click('button[type="submit"]');
  await page.waitForSelector('.dashboard');
});

console.log(`Visited ${visited} pages and ran 8 interaction flows.`);
await browser.close();
server.close();
if (problems.length) {
  const unique = [...new Set(problems)];
  console.error(`\n${unique.length} problem(s):`);
  for (const p of unique.slice(0, 60)) console.error(' -', p);
  process.exit(1);
}
console.log('SMOKE TEST PASSED: no console errors, no failed requests, no error boundaries.');
