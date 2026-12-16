#!/usr/bin/env node
// Counts physical lines per language, excluding node_modules, dist and lockfiles.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['node_modules', 'dist', '.git']);
const EXT = new Set(['.ts', '.tsx', '.css', '.html', '.mjs', '.json', '.md', '.svg']);
const totals = new Map();
const parts = { seed: 0, tests: 0, code: 0 };

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name) || name === 'package-lock.json') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else if (EXT.has(extname(name))) {
      const lines = readFileSync(p, 'utf8').split('\n').length - 1;
      const key = extname(name);
      totals.set(key, (totals.get(key) ?? 0) + lines);
      if (key === '.ts' || key === '.tsx') {
        if (name === 'seed.ts') parts.seed += lines;
        else if (name.endsWith('.test.ts')) parts.tests += lines;
        else parts.code += lines;
      }
    }
  }
}
walk(ROOT);
let sum = 0;
for (const [k, v] of [...totals].sort((a, b) => b[1] - a[1])) {
  console.log(k.padEnd(8), String(v).padStart(9));
  sum += v;
}
console.log('-'.repeat(18));
console.log('TOTAL'.padEnd(8), String(sum).padStart(9));
console.log(`\nTypeScript split: logic/UI ${parts.code}, tests ${parts.tests}, seed data ${parts.seed}`);
