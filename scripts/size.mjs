import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// Gzipped size limits in bytes, matched by file-name prefix.
// If a change really needs more, raise the limit in the same pull request and say why.
const BUDGET = { chunk: 11000, element: 1100, react: 900, index: 150 };

let over = false;
for (const f of readdirSync('dist').filter((f) => f.endsWith('.js'))) {
  const buf = readFileSync(`dist/${f}`);
  const gz = gzipSync(buf).length;
  const key = Object.keys(BUDGET).find((k) => f.startsWith(k));
  const limit = key ? BUDGET[key] : undefined;
  const bad = limit !== undefined && gz > limit;
  if (bad) over = true;
  console.log(
    f.padEnd(24), String(buf.length).padStart(6), 'B min', String(gz).padStart(6), 'B gzip',
    limit === undefined ? '(no budget)' : `(budget ${limit})`, bad ? 'OVER BUDGET' : '',
  );
}
if (over) {
  console.error('\nOver the size budget. Trim the change, or raise the budget in scripts/size.mjs and explain why in the pull request.');
  process.exit(1);
}
