// Collect writer files, drop duplicates (also against already-kept lines), split into judge batches.
// usage: node pool.mjs <round>   -> writes judge/r<round>-bNN.txt and judge/r<round>-bNN.map.json
import fs from 'node:fs';
const D = new URL('.', import.meta.url).pathname;
const round = process.argv[2];
const norm = s => s.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const words = s => new Set(norm(s).split(' ').filter(w => w.length > 3));
const similar = (a, b) => { const A = words(a), B = words(b); if (!A.size || !B.size) return false;
  let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size) >= 0.7; };
const kept = fs.existsSync(D + 'kept.json') ? JSON.parse(fs.readFileSync(D + 'kept.json')) : [];
const seen = fs.existsSync(D + 'seen.json') ? JSON.parse(fs.readFileSync(D + 'seen.json')) : [];
const pool = [];
let total = 0, dropped = 0;
for (const f of fs.readdirSync(D + 'write').filter(f => f.startsWith(`r${round}-`) || (round === '1' && /^w\d+\.txt$/.test(f))).sort()) {
  for (const raw of fs.readFileSync(D + 'write/' + f, 'utf8').split('\n')) {
    const m = raw.match(/^\s*\d+[.)]\s*(.+?)\s*$/); if (!m) continue;
    const line = m[1].replace(/^"(.*)"$/, '$1').trim(); total++;
    if ([...kept, ...seen, ...pool].some(o => norm(o) === norm(line) || similar(o, line))) { dropped++; continue; }
    pool.push(line);
  }
}
fs.writeFileSync(D + 'seen.json', JSON.stringify([...seen, ...pool], null, 1));
for (let i = 0; i * 100 < pool.length; i++) {
  const part = pool.slice(i * 100, i * 100 + 100), id = `r${round}-b${String(i + 1).padStart(2, '0')}`;
  fs.writeFileSync(`${D}judge/${id}.txt`, part.map((l, j) => `${j + 1}. ${l}`).join('\n') + '\n');
  fs.writeFileSync(`${D}judge/${id}.map.json`, JSON.stringify(part));
}
console.log({ total, dropped, toJudge: pool.length, batches: Math.ceil(pool.length / 100) });
