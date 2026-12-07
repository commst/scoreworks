// 해석 속도·같음: node test/parsebench.mjs <옛 score-parser.js|-> <PDF…> — 모든 줄 analyzeLine(regr.mjs와 같은 서명 + 경고)
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'fs';
const B = await import('../src/score-parser.js'), A = process.argv[2] !== '-' ? await import(process.argv[2]) : null;
let ta = 0, tb = 0, diff = 0, n = 0;
const sig = (P, sc) => (sc.lines.length ? sc.lines.map((l, i) => i) : [null]).map(id => { const r = P.analyzeLine(sc, id); return JSON.stringify([r.bars.map(b => [b.number, b.barLen, b.events.map(e => [e.t, e.dur, e.voice, e.midis, e.roll, e.grace, e.tied, e.accent])]), r.warnings, r.marks]); });
for (const f of process.argv.slice(3)) {
  const d = fs.readFileSync(f);
  let a, b; try { b = await B.loadScore(pdfjs, new Uint8Array(d)); if (A) a = await A.loadScore(pdfjs, new Uint8Array(d)); } catch (e) { continue; }
  let t = performance.now(); const sb = sig(B, b); tb += performance.now() - t;
  if (A) { t = performance.now(); const sa = sig(A, a); ta += performance.now() - t; const bad = sa.map((x, k) => x !== sb[k] ? k : -1).filter(k => k >= 0); if (bad.length) { diff++; console.log('DIFF', f.split('/').pop().slice(0, 12), bad.join(',')); } }
  n++;
}
console.log('files', n, 'diff', diff, 'analyze ms old', ta.toFixed(0), 'new', tb.toFixed(0));
