// 쪽 글자 보기(300번): node test/_dbgw.mjs <접두어> <쪽(0부터)> <정규식> — 오선 목록과 pdf.js 글자(자리·높이)
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import('../src/score-parser.js');
const S = (process.env.SW_ROOT || '/home/claude') + '/samples', pre = process.argv[2], pg = +process.argv[3], pat = new RegExp(process.argv[4]);
const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
const sc = await loadScoreCached(P, pdfjs, f);
const L = sc.layouts[pg];
L.staves.forEach((s, i) => console.log('staff', i, 'top', s.top.toFixed(1), 'bot', s.bottom.toFixed(1), 'mid', (s.mid ?? 0).toFixed(1), 'lines', s.lines && s.lines.length, 'line?', sc.lines.findIndex(l => l.staves && l.staves.some(q => q.page === pg && q.staff === i))));
const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(f)) }).promise;
const page = await doc.getPage(pg + 1), vp = page.getViewport({ scale: 1 }), tc = await page.getTextContent();
for (const it of tc.items) if (pat.test(it.str)) console.log(JSON.stringify(it.str), 'x', it.transform[4].toFixed(1), 'y(top-down)', (vp.height - it.transform[5]).toFixed(1), 'h', it.height.toFixed(1));
