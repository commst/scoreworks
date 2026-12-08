const __SWR = process.env.SW_ROOT || '/home/claude';
// 한 마디의 머리·점 글자 보기: node test/_dots.mjs <접두어> <줄> <마디>
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import(process.env.PARSER || '../src/score-parser.js');
const [pre, line, num] = process.argv.slice(2), S = process.env.SAMPLES || __SWR + '/samples';
const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
const sc = await loadScoreCached(P, pdfjs, f);
const r = P.analyzeLine(sc, sc.lines.length ? +line : null);
const k = r.bars.findIndex(b => b.number === +num), g = r.geo[k], st = sc.layouts[g.page].staves[g.staff];
console.log('staff', st.top.toFixed(2), st.bottom.toFixed(2), 'sp', ((st.bottom - st.top) / 4).toFixed(2), 'x', g.x0.toFixed(1), g.x1.toFixed(1));
const pg = sc.pages ? sc.pages[g.page] : null;
const gl = (pg && pg.glyphs) || [];
for (const q of gl) if (q.ox >= g.x0 - 2 && q.ox <= g.x1 + 2 && q.oy >= st.top - 15 && q.oy <= st.bottom + 15) console.log(q.code, q.font, 'ox', q.ox.toFixed(2), 'oy', q.oy.toFixed(2), 'x0', q.x0.toFixed(2), 'x1', q.x1.toFixed(2), 'sz', q.size.toFixed(1));
