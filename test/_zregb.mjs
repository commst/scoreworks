// 해석기 회귀(260번): node test/_zregb.mjs <옛 score-parser.js 절대경로> <PDF…> — 줄마다 사건(시각·길이·성부·음·붙임줄·꾸밈음·악센트)이 바뀐 마디 번호
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
const A = await import(process.argv[2]), B = await import('../src/score-parser.js');
const sigb = b => b.number + ':' + b.barLen + ':' + b.events.map(e => e.t + '/' + e.dur + '/' + e.voice + (e.midis || '') + (e.roll ? 'r' : '') + (e.grace || '') + (e.accent ? 'a' : '') + (e.tie ? 'T' : '') + (e.pcs ? 'p' + e.pcs.length : '') + (e.slurS || '') + (e.slurE || '')).join(',') + '|' + b.warnings.join(';');
let diff = 0;
for (const f of process.argv.slice(3)) {
  const d = fs.readFileSync(f); let a, b;
  try { a = await A.loadScore(pdfjs, new Uint8Array(d)); b = await B.loadScore(pdfjs, new Uint8Array(d)); } catch (e) { console.log('ERR', f); continue; }
  const ids = a.lines.length ? a.lines.map((l, i) => i) : [null];
  for (const id of ids) { const ra = A.analyzeLine(a, id), rb = B.analyzeLine(b, id);
    const n = Math.max(ra.bars.length, rb.bars.length), bad = [];
    for (let k = 0; k < n; k++) { const x = ra.bars[k], y = rb.bars[k]; if (!x || !y || sigb(x) !== sigb(y)) bad.push(x ? x.number : y.number); }
    if (bad.length) { diff++; console.log('DIFF', f.split('/').pop().slice(0, 8), 'line', id, (a.lines[id]||{}).name||'', 'bars', bad.slice(0, 30).join(',')); } }
}
console.log('done diff', diff);
