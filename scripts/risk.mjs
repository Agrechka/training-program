#!/usr/bin/env node
// Says whether a branch is "green" (small, app-only, tested: may merge without the owner once that is switched on)
// or "owner" (waits for the owner). Decided from the changed files alone, never from what an agent thinks of its fix.
// Why and what counts: docs/decisions/2026-12-17-fixing-reported-problems.md.
//
//   node scripts/risk.mjs [base]       compares HEAD with base (default origin/main); prints JSON, exits 0 green, 1 owner
//
// /fixreports runs the copy on main (git show origin/main:scripts/risk.mjs), so a branch can't loosen its own check.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const MAX_LINES = 60; // changed lines outside tests

// Glob-ish: ** any depth, * one name.
const re = (glob) => new RegExp('^' + glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$');
const any = (globs) => { const r = globs.map(re); return (f) => r.some((x) => x.test(f)); };

const isTest = any(['app/test/**', 'coach-core/test/**', 'e2e/*.spec.ts']);
const isApp = any(['app/src/screens/**', 'app/src/lib/**']);
// In app/src/lib, but where a mistake loses or leaks data, or changes what the owner chose.
const isGuarded = any([
  'app/src/lib/data.svelte.ts', // training data: writes
  'app/src/lib/outbox.ts', // offline logs
  'app/src/lib/account.ts', // download and delete my data
  'app/src/lib/reports.ts', // problem reports and their screenshots
  'app/src/lib/version.ts', // how the app updates itself
  'app/src/lib/contact.ts', // public address, donation link
  'app/src/lib/quotes.json', // judged lines
  'app/src/lib/holiday-quotes.json', // the owner's choice
]);
const isDoc = any(['docs/status.md', 'docs/app-map.md']);

/** @param files {{path: string, lines: number}[]} */
export function judge(files) {
  const reasons = [];
  if (files.length === 0) reasons.push('nothing changed');
  for (const { path } of files) {
    if (isTest(path) || isDoc(path)) continue;
    if (isApp(path) && !isGuarded(path)) continue;
    reasons.push(`${path} is outside what may merge alone`);
  }
  const lines = files.filter((f) => !isTest(f.path) && !isDoc(f.path)).reduce((n, f) => n + f.lines, 0);
  if (lines > MAX_LINES) reasons.push(`${lines} changed lines outside tests (at most ${MAX_LINES})`);
  if (!files.some((f) => isTest(f.path))) reasons.push('no test added or changed');
  return { risk: reasons.length ? 'owner' : 'green', lines, reasons };
}

function changed(base) {
  const out = execFileSync('git', ['diff', '--numstat', '--no-renames', `${base}...HEAD`], { encoding: 'utf8' });
  return out.split('\n').filter(Boolean).map((l) => {
    const [a, d, path] = l.split('\t');
    // Binary files count as large.
    return { path, lines: a === '-' ? MAX_LINES + 1 : Number(a) + Number(d) };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = judge(changed(process.argv[2] ?? 'origin/main'));
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.risk === 'green' ? 0 : 1);
}
