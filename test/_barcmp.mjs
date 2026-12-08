const __SWR = process.env.SW_ROOT || '/home/claude';
// 두 마디를 모든 줄에서 견줌: node test/_barcmp.mjs <접두어> <마디A> <마디B> → 리듬·음·표시가 다른 줄
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import(process.env.PARSER || '../src/score-parser.js');
const [pre, A, B] = process.argv.slice(2), S = process.env.SAMPLES || __SWR + '/samples';
const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
const sc = await loadScoreCached(P, pdfjs, f);
const fmt = e => `${e.voice}${String(e.t)}+${String(e.dur)}${e.midis && e.midis.length ? '[' + e.midis.join(',') + ']' : ''}p${e.pos ?? ''}${e.tie ? 'T' : ''}${e.sus ? 'S' + e.sus : ''}${e.accent ? '>' : ''}${e.stac ? '.' : ''}${e.roll ? '~' : ''}${e.xh ? 'x' : ''}${e.grace ? 'g' : ''}${e.tied ? 't' : ''}`;
for (let i = 0; i < Math.max(1, sc.lines.length); i++) {
  const r = P.analyzeLine(sc, sc.lines.length ? i : null);
  const a = r.bars.find(b => b.number === +A), b = r.bars.find(b => b.number === +B);
  if (!a || !b) continue;
  const fa = a.events.map(fmt).join(' '), fb = b.events.map(fmt).join(' ');
  const same = fa === fb;
  console.log(same ? 'same' : 'DIFF', i, sc.lines[i] ? sc.lines[i].label : '', String(a.barLen), String(b.barLen));
  if (!same || process.env.V) { console.log('   ' + A + ': ' + fa + ' | ' + (a.warnings || []).join(';')); console.log('   ' + B + ': ' + fb + ' | ' + (b.warnings || []).join(';')); }
  const md = m => (r.marks.dyn || []).length;
}
