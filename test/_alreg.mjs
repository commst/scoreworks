const __SWR = process.env.SW_ROOT || '/home/claude';
// 302번: 앱의 줄 맞춰 읽기(alignRaw — 큰보표 짝 alignCrossStaff + 다른 줄 alignToSystem)까지 거친 결과를 옛·새 해석기로 견줌
//   PREV=<옛 score-parser.js> node test/_alreg.mjs <접두어…>   (기본: 다섯 곡 총보) → 줄·마디별로 바뀐 사건
// snap.mjs는 analyzeLine만 보므로 alignToSystem을 고치면 이것으로 함께 본다. 월광 스코어(2bc31eef)는 앱처럼 short(숨은 쉼표) 켬
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const A = await import(process.env.PREV || __SWR + '/prev/score-parser.js'), B = await import('../src/score-parser.js');
const S = __SWR + '/samples', pres = process.argv.slice(2).length ? process.argv.slice(2) : ['61c75dd1', '2bc31eef', '363ca361', '9203ad49', '5b2e1f54', '6a8c363c', '5a5e4c8e'];
const sig = b => `${b.barLen}|` + b.events.map(e => `${e.voice}${e.t}+${e.dur}${e.sus ? '~' + e.sus : ''}${e.tie ? 'T' : ''}[${(e.midis || []).join('.')}]`).join(' ');
const NEED = /박자보다 김|마디 길이를 넘음|마디선이 보이지 않아/;
function run(P, sc, short) {
  const raw = sc.lines.map((l, i) => P.analyzeLine(sc, i)), out = [];
  for (let i = 0; i < raw.length; i++) {
    let r = raw[i]; const L = sc.lines[i], pid = /\(윗줄\)/.test(L.label || '') ? i + 1 : /\(아랫줄\)/.test(L.label || '') ? i - 1 : null;
    if (pid != null && sc.lines[pid] && sc.lines[pid].name === L.name) r = P.alignCrossStaff(r, raw[pid]);
    if (r.bars.some(b => b.warnings.some(w => NEED.test(w) || (short && /쉼표 일부 숨김/.test(w))))) r = P.alignToSystem(r, raw.map((x, k) => k === i ? null : x).filter(Boolean), { short });
    out.push(r);
  }
  return out;
}
let tot = 0;
for (const pre of pres) {
  const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
  const short = pre === '2bc31eef';
  const ra = run(A, await loadScoreCached(A, pdfjs, f), short), sb = await loadScoreCached(B, pdfjs, f), rb = run(B, sb, short);
  let n = 0;
  for (let i = 0; i < rb.length; i++) {
    const ma = new Map(ra[i].bars.map(b => [b.number, b]));
    for (const b of rb[i].bars) { const a = ma.get(b.number); if (a && sig(a) === sig(b)) continue; n++;
      console.log(`${pre} [${i}] ${sb.lines[i].label} ${b.number}\n   옛 ${a ? sig(a) : '-'}  ${a ? a.warnings.join(';').slice(0, 50) : ''}\n   새 ${sig(b)}  ${b.warnings.join(';').slice(0, 50)}`); }
  }
  console.log(`== ${pre} 바뀐 마디 ${n}`); tot += n;
}
console.log('합', tot);
