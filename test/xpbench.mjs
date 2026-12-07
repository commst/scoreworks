// extractPages 속도·같음 확인: node test/xpbench.mjs <옛 score-parser.js|-> <PDF…>  (옛 판을 주면 결과 JSON이 같은지도)
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'fs';
const B = await import('../src/score-parser.js'), A = process.argv[2] !== '-' ? await import(process.argv[2]) : null;
let ta = 0, tb = 0, diff = 0, n = 0;
for (const f of process.argv.slice(3)) {
  const d = new Uint8Array(fs.readFileSync(f));
  let doc; try { doc = await pdfjs.getDocument({ data: d.slice(), verbosity: 0 }).promise; } catch (e) { continue; }
  let t = performance.now(); const pb = await B.extractPages(doc, pdfjs.OPS); tb += performance.now() - t;
  if (A) { const doc2 = await pdfjs.getDocument({ data: d.slice(), verbosity: 0 }).promise; t = performance.now(); const pa = await A.extractPages(doc2, pdfjs.OPS); ta += performance.now() - t;
    const sa = JSON.stringify(pa), sb = JSON.stringify(pb); if (sa !== sb) { diff++; console.log('DIFF', f.split('/').pop().slice(0, 12)); } await doc2.destroy(); }
  await doc.destroy(); n++;
}
console.log('files', n, 'diff', diff, 'ms old', ta.toFixed(0), 'new', tb.toFixed(0));
