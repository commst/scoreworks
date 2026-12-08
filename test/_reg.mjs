// 302번: 쪽 영역의 악보 글자·그림·오선 보기: node test/_reg.mjs <접두어> <쪽(0부터)> <x0> <x1> <y0> <y1>
const __SWR = process.env.SW_ROOT || '/home/claude';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import(process.env.PARSER || '../src/score-parser.js');
const [pre, pgI, x0, x1, y0, y1] = process.argv.slice(2).map((v, i) => i ? +v : v), S = __SWR + '/samples';
const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
const sc = await loadScoreCached(P, pdfjs, f);
const pg = sc.pages[pgI];
for (const q of pg.glyphs) if (q.ox >= x0 && q.ox <= x1 && q.oy >= y0 && q.oy <= y1) console.log('G', q.code, 'ox', q.ox.toFixed(2), 'oy', q.oy.toFixed(2), 'x1', q.x1.toFixed(2), 'sz', q.size.toFixed(1), /Music|Anast|Maestro|Opus|Bravura|Petr|Jazz|Finale/i.test(q.font) ? '' : q.font);
for (const d of pg.drawings) { const r = d.rect; if (!r) continue; if (r.x1 < x0 || r.x0 > x1 || r.y1 < y0 || r.y0 > y1) continue; if (r.width > 60) continue;
  console.log('D', d.type, d.items.map(i => i.op).join(''), 'x', r.x0.toFixed(2), r.x1.toFixed(2), 'y', r.y0.toFixed(2), r.y1.toFixed(2), d.stem ? 'stem' : ''); }
const L = sc.layouts[pgI]; for (const [i, s] of L.staves.entries()) if (s.bottom > y0 - 20 && s.top < y1 + 20) console.log('STAFF', i, 'line', L.lineOf[i], s.top.toFixed(2), s.bottom.toFixed(2));
