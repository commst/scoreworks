const __SWR = process.env.SW_ROOT || '/home/claude';
// 앱처럼 줄 맞춰 읽은(alignCrossStaff·alignToSystem) 마디 보기: node test/_appbars.mjs <접두어> <줄> <마디…>   (PARSER=다른 해석기, SHORT=1 숨은 쉼표 다시 읽기)
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import(process.env.PARSER || '../src/score-parser.js');
const [pre, li, ...ns] = process.argv.slice(2), S = process.env.SAMPLES || __SWR + '/samples';
const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
const sc = await loadScoreCached(P, pdfjs, f), short = !!process.env.SHORT, i = +li;
const raw = sc.lines.map((l, k) => P.analyzeLine(sc, k)), NEED = /박자보다 김|마디 길이를 넘음|마디선이 보이지 않아/;
let r = raw[i]; const L = sc.lines[i], pid = /\(윗줄\)/.test(L.label || '') ? i + 1 : /\(아랫줄\)/.test(L.label || '') ? i - 1 : null;
if (pid != null && sc.lines[pid] && sc.lines[pid].name === L.name) r = P.alignCrossStaff(r, raw[pid]);
if (r.bars.some(b => b.warnings.some(w => NEED.test(w) || (short && /쉼표 일부 숨김/.test(w))))) r = P.alignToSystem(r, raw.filter((x, k) => k !== i), { short });
for (const n of ns) { const b = r.bars.find(b => b.number === +n); if (!b) { console.log(n, '-'); continue; }
  console.log(L.label, n, String(b.barLen), b.warnings.join(';'));
  for (const e of b.events) console.log('  ', e.voice, String(e.t), String(e.dur), e.tie ? 'T' : '', (e.midis || []).join(','), e.sus ? 'sus' + e.sus : ''); }
