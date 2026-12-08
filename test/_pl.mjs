const __SWR = process.env.SW_ROOT || '/home/claude';
// 줄 목록·마디 사건 보기: node test/_pl.mjs <접두어> [줄] [마디부터] [마디까지]
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import(process.env.PARSER || '../src/score-parser.js');
const [pre, line, a, b] = process.argv.slice(2), S = process.env.SAMPLES || __SWR + '/samples';
const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
const sc = await loadScoreCached(P, pdfjs, f);
if (line == null) { sc.lines.forEach((l, i) => console.log(i, l.label, l.role || '')); process.exit(0); }
const r = P.analyzeLine(sc, sc.lines.length ? +line : null);
const from = +(a || 1), to = +(b || from);
for (const w of r.marks.words || []) { const bi = Math.floor(w.p0); const bb = r.bars[bi]; if (bb && bb.number >= from && bb.number <= to) console.log('WORD', bb.number, (w.p0 - bi).toFixed(3), JSON.stringify(w.text)); }
r.bars.forEach((bb, bi) => { if (bb.number < from || bb.number > to) return;
  console.log('BAR', bb.number, 'len', String(bb.barLen.n + '/' + bb.barLen.d), 'pg', r.geo[bi] && r.geo[bi].page, (bb.warnings || []).map(w => w.text || w).join(';'));
  for (const e of bb.events) console.log('  ', e.voice, String(e.t.n + '/' + e.t.d), String(e.dur.n + '/' + e.dur.d), 'pos', e.pos, 'm', (e.midis || []).join(','), e.tie ? 'TIE' : '', e.sus ? 'sus' + String(e.sus) : '', e.x != null ? 'x' + e.x.toFixed(1) : '', e.accent ? 'ACC' : '', e.art ? JSON.stringify(e.art) : '', e.dyn != null ? 'dyn' + e.dyn : '', e.roll ? 'ROLL' : '', e.xh ? 'XH' : '', e.grace ? 'GRACE' : '');
});
