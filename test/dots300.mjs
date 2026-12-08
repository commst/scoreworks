const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 300번 해석기 점(.) 읽기: ① 겹점은 앞 점 바로 옆·사이에 다른 머리 없을 때만(미락흘 232마디 ♪.♪. → ♪..) ② 타악 다섯 줄 오선·쉼표도 다음 음의 스타카토 점을
// 점음표·점쉼표 점으로 가져가지 않음(월광 쇠 38마디 ♩ → ♩., 소금 30마디·징 55마디 16분쉼표) ③ 꾸밈음 작은 머리 밑의 점은 제 점(달빛항해 Score 판 장구 41마디 아랫성부 ♩.)
// node test/dots300.mjs   (샘플: 미락흘 총보 5b2e1f54, 월광 총보 2bc31eef, 달빛항해 Score 판 6a8c363c)
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import('../src/score-parser.js');
const SAMPLES = process.env.SAMPLES || __SWR + '/samples';
const file = pre => SAMPLES + '/' + fs.readdirSync(SAMPLES).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const bar = (r, n) => r.bars.find(b => b.number === n);
const rhythm = b => b.events.filter(e => !e.grace).map(e => e.voice + e.t + '/' + e.dur).sort().join(' ');
{ const sc = await loadScoreCached(P, pdfjs, file('5b2e1f54'));
  // 같은 리듬으로 적힌 줄(저피리·장구·꽹과리·심벌·모듬북·신디 — 선율 줄은 두 마디 리듬이 다름), 232마디에 '쉼표 숨김' 추정 없음
  let same = 0, warn = 0; const L = [5, 6, 7, 8, 9, 10, 11];
  for (const i of L) { const r = P.analyzeLine(sc, i), a = bar(r, 231), b = bar(r, 232); if (rhythm(a) === rhythm(b) && String(b.barLen) === String(a.barLen)) same++; }
  for (let i = 0; i < sc.lines.length; i++) { const b = bar(P.analyzeLine(sc, i), 232); if (b && b.warnings.some(w => /숨김|넘음|김 →/.test(w))) warn++; }
  ok(same === L.length && warn === 0, `미락흘 231·232마디 같은 리듬(${same}/${L.length}줄), 232마디 추정 경고 ${warn}`); }
{ const sc = await loadScoreCached(P, pdfjs, file('2bc31eef'));
  const soe = P.analyzeLine(sc, 15), so = P.analyzeLine(sc, 0), jing = P.analyzeLine(sc, 16);
  const b38 = bar(soe, 38); ok(String(b38.barLen) === '3/2' && b38.events.some(e => String(e.t) === '3/8' && String(e.dur) === '1/4'), '월광 쇠 38마디 3/2, 둘째 음 ♩(1/4) — 다음 음 스타카토 점을 가져가지 않음');
  ok(['30', '32'].every(n => String(bar(so, +n).barLen) === '3/2'), '월광 소금 30·32마디 3/2(16분쉼표가 다음 음 스타카토 점을 가져가지 않음)');
  ok(String(bar(jing, 55).barLen) === '3/2' && String(bar(jing, 17).barLen) === '3/2', '월광 징 17·55마디 3/2'); }
{ const sc = await loadScoreCached(P, pdfjs, file('6a8c363c')), r = P.analyzeLine(sc, 10), b = bar(r, 41);
  ok(b.events.some(e => e.voice === 'L' && String(e.t) === '7/8' && String(e.dur) === '3/8') && !b.warnings.length, '달빛항해 Score 판 장구 41마디 아랫성부 ♩.(꾸밈음 밑의 점은 제 점)'); }
console.log(bad ? `FAILED ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
