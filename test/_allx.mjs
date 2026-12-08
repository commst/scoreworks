const __SWR = process.env.SW_ROOT || '/home/claude';
// 한 마디의 모든 줄 사건(x·t) 보기: node test/_allx.mjs <접두어> <마디>
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import(process.env.PARSER || '../src/score-parser.js');
const [pre, bn] = process.argv.slice(2), S = process.env.SAMPLES || __SWR + '/samples';
const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
const sc = await loadScoreCached(P, pdfjs, f);
sc.lines.forEach((l, i) => { const r = P.analyzeLine(sc, i); const k = r.bars.findIndex(b => b.number === +bn); if (k < 0) return; const b = r.bars[k];
  console.log(i, l.label, 'len', String(b.barLen), 'pg', r.geo[k] && r.geo[k].page, b.warnings.join(';').slice(0, 60));
  console.log('   ', b.events.filter(e => !e.tie).map(e => e.voice + String(e.t) + '@' + (e.x != null ? e.x.toFixed(1) : '-')).join(' ')); });
