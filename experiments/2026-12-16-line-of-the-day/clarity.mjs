// Keep the lines the clarity judge said YES to.
// usage: node clarity.mjs <lines.json> <tag>
//   reads  clarity/b<N>.txt (the numbered batches it writes on the first run) and clarity/b<N>.<tag>.txt (the judge's answers)
//   writes clear-<tag>.json (kept) and unclear-<tag>.json ([line, reason] removed)
// First run without answers: it only writes the batches of 100 for the judges.
import fs from 'node:fs';
const D = new URL('.', import.meta.url).pathname;
const [file, tag] = process.argv.slice(2);
const lines = JSON.parse(fs.readFileSync(file, 'utf8'));
fs.mkdirSync(D + 'clarity', { recursive: true });
const batches = Math.ceil(lines.length / 100);
const keep = [], out = []; let missing = 0;
for (let b = 1; b <= batches; b++) {
  const part = lines.slice((b - 1) * 100, b * 100);
  fs.writeFileSync(`${D}clarity/b${b}.txt`, part.map((l, j) => `${j + 1}. ${l}`).join('\n') + '\n');
  const answers = `${D}clarity/b${b}.${tag}.txt`;
  if (!fs.existsSync(answers)) { missing += part.length; continue; }
  const v = {};
  for (const l of fs.readFileSync(answers, 'utf8').split('\n')) {
    const m = l.match(/^\s*(\d+)\s*\|\s*(YES|NO)\s*\|\s*(.*)$/i); if (m) v[+m[1]] = [m[2].toUpperCase(), m[3].trim()];
  }
  part.forEach((q, i) => { const r = v[i + 1]; if (!r) { missing++; return; } (r[0] === 'YES' ? keep : out).push([q, r[1]]); });
}
fs.writeFileSync(`${D}clear-${tag}.json`, JSON.stringify(keep.map((x) => x[0]), null, 1));
fs.writeFileSync(`${D}unclear-${tag}.json`, JSON.stringify(out, null, 1));
console.log({ batches, kept: keep.length, removed: out.length, missing });
