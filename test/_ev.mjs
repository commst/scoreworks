// 302번: 줄·마디 사건을 JSON으로(모든 칸): node test/_ev.mjs <접두어> <줄> <마디…>
const __SWR = process.env.SW_ROOT || '/home/claude';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import(process.env.PARSER || '../src/score-parser.js');
const [pre, line, ...nums] = process.argv.slice(2), S = __SWR + '/samples';
const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
const sc = await loadScoreCached(P, pdfjs, f);
const r = P.analyzeLine(sc, sc.lines.length ? +line : null);
for (const b of r.bars) if (nums.includes(String(b.number))) console.log(b.number, String(b.barLen), JSON.stringify(b.warnings), '\n ', b.events.map(e => JSON.stringify(e, (k, v) => v && typeof v === 'object' && 'n' in v && 'd' in v ? v.n + '/' + v.d : v)).join('\n  '), '\n geo', JSON.stringify(r.geo[r.bars.indexOf(b)]));
