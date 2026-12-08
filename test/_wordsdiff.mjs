// 299번 — 지시 글자(marks.words)만 견줌: node test/_wordsdiff.mjs <이전 score-parser.js> <악보들> → 파일 줄 +마디:글자 / −마디:글자
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
const A = await import(process.argv[2]), B = await import('../src/score-parser.js');
const T = { files: 0, add: 0, lost: 0 };
const key = (r, w) => (r.bars[Math.floor(w.p0)]?.number ?? '?') + ':' + w.text;
for (const f of process.argv.slice(3)) {
  const d = fs.readFileSync(f); let a, b; try { a = await A.loadScore(pdfjs, new Uint8Array(d)); b = await B.loadScore(pdfjs, new Uint8Array(d)); } catch (e) { continue; }
  const ids = a.lines.length ? a.lines.map((l, i) => i) : [null], out = [];
  for (const id of ids) {
    const ra = A.analyzeLine(a, id), rb = B.analyzeLine(b, id);
    const wa = (ra.marks?.words || []).map(w => key(ra, w)), wb = (rb.marks?.words || []).map(w => key(rb, w));
    const rest = [...wb], lost = [];
    for (const k of wa) { const i = rest.indexOf(k); if (i >= 0) rest.splice(i, 1); else lost.push(k); }
    if (rest.length || lost.length) { out.push((id ?? 0) + ' ' + [...rest.map(k => '+' + k), ...lost.map(k => '-' + k)].join(' | ')); T.add += rest.length; T.lost += lost.length; }
  }
  T.files++; if (out.length) console.log(f.split('/').pop().slice(0, 8), out.join(' ;; '));
}
console.log('TOTAL', JSON.stringify(T));
