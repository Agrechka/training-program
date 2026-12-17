// Read both judges' answers for a round, keep lines both said YES to, append to kept.json.
// usage: node keep.mjs <round>
import fs from 'node:fs';
const D = new URL('.', import.meta.url).pathname;
const round = process.argv[2];
const kept = fs.existsSync(D + 'kept.json') ? JSON.parse(fs.readFileSync(D + 'kept.json')) : [];
const yes = f => { const s = new Set(); for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
  const m = l.match(/^\s*(\d+)\s*\|\s*(YES|NO)\b/i); if (m && m[2].toUpperCase() === 'YES') s.add(+m[1]); } return s; };
let judged = 0, added = 0;
for (const f of fs.readdirSync(D + 'judge').filter(f => f.startsWith(`r${round}-`) && f.endsWith('.map.json')).sort()) {
  const id = f.replace('.map.json', ''), lines = JSON.parse(fs.readFileSync(D + 'judge/' + f));
  const a = D + `judge/${id}.j1.txt`, b = D + `judge/${id}.j2.txt`;
  if (!fs.existsSync(a) || !fs.existsSync(b)) { console.log('missing verdicts for', id); continue; }
  const A = yes(a), B = yes(b); judged += lines.length;
  lines.forEach((l, i) => { if (A.has(i + 1) && B.has(i + 1)) { kept.push(l); added++; } });
}
fs.writeFileSync(D + 'kept.json', JSON.stringify(kept, null, 1));
console.log({ judged, added, keptTotal: kept.length });
