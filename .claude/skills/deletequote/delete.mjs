// Removes a line of the day from app/src/lib/quotes.json and says which line shows today instead.
// node .claude/skills/deletequote/delete.mjs [--check] [words from the line]
// Without words: today's line (the phone's day, here the Mac's). --check changes nothing.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { lineFor } from '../../../app/src/lib/quote.ts';

const LIST = 'app/src/lib/quotes.json';
const HOLIDAYS = 'app/src/lib/holiday-quotes.json'; // a day's own line: without it, that day shows one from the list
const REMOVED = 'experiments/2026-12-16-line-of-the-day/data/removed-by-owner.json';
const args = process.argv.slice(2);
const check = args.includes('--check');
const words = args.filter((a) => a !== '--check').join(' ').trim().toLowerCase();

const lines = JSON.parse(readFileSync(LIST, 'utf8'));
const holidays = JSON.parse(readFileSync(HOLIDAYS, 'utf8'));
let line;
if (words) {
  const found = [...lines, ...Object.values(holidays)].filter((l) => l.toLowerCase().includes(words));
  if (found.length !== 1) {
    console.log(found.length ? `SEVERAL LINES MATCH (${found.length}):\n${found.slice(0, 10).map((l) => `- ${l}`).join('\n')}` : 'NO LINE MATCHES');
    process.exit(2);
  }
  line = found[0];
} else line = lineFor(lines, holidays);
const holiday = Object.keys(holidays).find((h) => holidays[h] === line);

console.log(`LINE: ${line}${holiday ? `\nHOLIDAY LINE: ${holiday}` : ''}`);
if (check) { console.log('CHECK ONLY: nothing changed'); process.exit(0); }

const kept = lines.filter((l) => l !== line);
if (holiday) {
  delete holidays[holiday];
  writeFileSync(HOLIDAYS, JSON.stringify(holidays, null, 1) + '\n');
} else writeFileSync(LIST, `[\n${kept.map((l) => ` ${JSON.stringify(l)}`).join(',\n')}\n]`);
const removed = existsSync(REMOVED) ? JSON.parse(readFileSync(REMOVED, 'utf8')) : [];
removed.push({ line, removed: new Date().toISOString().slice(0, 10) });
writeFileSync(REMOVED, JSON.stringify(removed, null, 1) + '\n');
console.log(`REMOVED (${kept.length} lines left)`);
console.log(`TODAY NOW: ${lineFor(kept, holidays)}`);
