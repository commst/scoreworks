// 302번: 쪽 영역의 덧줄(drawings.ledgers): node test/_led.mjs <접두어> <쪽> <x0> <x1> <y0> <y1>
const __SWR = process.env.SW_ROOT || '/home/claude';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import(process.env.PARSER || '../src/score-parser.js');
const [pre, pgI, x0, x1, y0, y1] = process.argv.slice(2).map((v, i) => i ? +v : v), S = __SWR + '/samples';
const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
const sc = await loadScoreCached(P, pdfjs, f);
for (const l of sc.pages[pgI].drawings.ledgers || []) if (l.x1 >= x0 && l.x0 <= x1 && l.y >= y0 && l.y <= y1) console.log('L', l.x0.toFixed(2), l.x1.toFixed(2), 'y', l.y.toFixed(2));
