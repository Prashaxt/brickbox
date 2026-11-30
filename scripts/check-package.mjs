// Checks the built package the way a user's tools will see it. Run after `npm run build`.
// It needs nothing but Node. publint and are-the-types-wrong run as separate CI steps.
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '..');
const require = createRequire(resolve(root, 'package.json'));
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));

let failed = 0;
const ok = (msg) => console.log('  ok   ', msg);
const bad = (msg) => { failed++; console.log('  FAIL ', msg); };
const check = (cond, msg) => (cond ? ok(msg) : bad(msg));
const section = (t) => console.log('\n' + t);

if (!existsSync(resolve(root, 'dist'))) {
  console.error('dist/ is missing. Run `npm run build` first.');
  process.exit(1);
}

// What each entry point must export. Add a line here when a module is added.
const EXPECTED = {
  '.': ['brickbox'],
  './react': ['BrickBox'],
  './element': ['BrickBoxElement', 'defineBrickBox'],
};

// 1. Every file the package.json points at exists.
section('Files named in package.json exist');
const paths = new Set();
const walk = (v) => { if (typeof v === 'string') paths.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
['main', 'module', 'types'].forEach((k) => pkg[k] && paths.add(pkg[k]));
walk(pkg.exports);
walk(pkg.typesVersions);
for (const p of [...paths].sort()) check(existsSync(resolve(root, p)), p);

// 2. Entry points load in plain Node, as ESM and as CommonJS, and agree.
section('Entry points load in Node (no browser)');
check(typeof window === 'undefined', 'this check runs without window');
for (const [sub, names] of Object.entries(EXPECTED)) {
  const entry = pkg.exports[sub];
  const label = sub === '.' ? 'brickbox' : 'brickbox' + sub.slice(1);
  let esm, cjs;
  try { esm = await import(pathToFileURL(resolve(root, entry.import.default)).href); } catch (e) { bad(`${label} (ESM) failed to load: ${e.message}`); }
  try { cjs = require(resolve(root, entry.require.default)); } catch (e) { bad(`${label} (CJS) failed to load: ${e.message}`); }
  if (esm) check(names.every((n) => n in esm), `${label} (ESM) exports ${names.join(', ')}`);
  if (cjs) check(names.every((n) => n in cjs), `${label} (CJS) exports ${names.join(', ')}`);
  if (esm && cjs) {
    const a = Object.keys(esm).sort().join(), b = Object.keys(cjs).sort().join();
    check(a === b, `${label}: ESM and CJS export the same names`);
  }
}
check(typeof window === 'undefined' && typeof document === 'undefined', 'loading the package added no browser globals');

// 3. The published tarball holds only what we mean to publish.
section('Published files (npm pack --dry-run)');
let files = [];
try {
  const out = execSync('npm pack --dry-run --json', { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  files = JSON.parse(out)[0].files.map((f) => f.path);
} catch (e) { bad('npm pack failed: ' + e.message); }
const allowed = /^(dist\/[^/]+|package\.json|README\.md|LICENSE|CHANGELOG\.md)$/;
const stray = files.filter((f) => !allowed.test(f));
check(files.length > 0, `${files.length} files would be published`);
check(stray.length === 0, stray.length ? 'unexpected files would be published: ' + stray.join(', ') : 'nothing outside dist/ and the standard files');
for (const must of ['package.json', 'README.md', 'LICENSE']) check(files.includes(must), `${must} is included`);
check(!files.some((f) => /\.(map|test\.[jt]sx?)$/.test(f)), 'no source maps or test files');

console.log(failed ? `\n${failed} check(s) failed.` : '\nAll package checks passed.');
process.exit(failed ? 1 : 0);
