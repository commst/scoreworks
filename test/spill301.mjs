const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 301번 남은 잘림 마디: ① 두 성부의 같은 음·2도를 옆에 붙여 적은 것(맞닿은 기둥의 주인, 두 번 찍은 점 나눠 갖기 — 프론티어 대금 42·74·134, 해금 74, 피리 132,
// 대금 파트보) ② 기둥이 다른 머리에서 끝나면 그 머리의 기둥(소나기 장고 186) ③ 성부 끝 음 하나만 기둥을 반대로(소나기 장고 189·191·192)
// ④ 겹쳐 그린 쉼표 둘(월광 소금 31) ⑤ 머리와 같은 자리 쉼표는 다른 성부(월광 모듬북 81~83)
// node test/spill301.mjs   (샘플: 프론티어 9203ad49·대금 파트보 52f7f3f4, 소나기 61c75dd1, 월광 2bc31eef)
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import(process.env.PARSER || "../src/score-parser.js");
const SAMPLES = process.env.SAMPLES || __SWR + '/samples';
const file = pre => SAMPLES + '/' + fs.readdirSync(SAMPLES).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const bar = (r, n) => r.bars.find(b => b.number === n);
const clean = (r, n, len) => { const b = bar(r, n); return b && String(b.barLen) === len && !b.warnings.some(w => /숨김|넘음|김 →/.test(w)); };
const at = (b, v, t, d) => b.events.some(e => e.voice === v && String(e.t) === t && String(e.dur) === d);
{ const sc = await loadScoreCached(P, pdfjs, file('9203ad49'));
  const dg = P.analyzeLine(sc, 1), pr = P.analyzeLine(sc, 3), hg = P.analyzeLine(sc, 16);
  ok([42, 74, 134].every(n => clean(dg, n, '5/4') && at(bar(dg, n), 'R', '0', '3/8') && at(bar(dg, n), 'L', '0', '3/4')), '프론티어 대금 42·74·134: 5/4, 위 ♩.(3/8)·아래 𝅗𝅥.(3/4)이 같은 때');
  ok(clean(hg, 74, '5/4') && at(bar(hg, 74), 'R', '0', '3/8') && at(bar(hg, 74), 'L', '0', '3/4'), '프론티어 해금 74: 5/4, 왼쪽 𝅗𝅥.·오른쪽 ♩.이 같은 때(두 번 찍은 점)');
  ok(clean(pr, 132, '5/4') && at(bar(pr, 132), 'L', '0', '3/4'), '프론티어 피리 132: 5/4, 아래 𝅗𝅥.이 처음부터'); }
{ const sc = await loadScoreCached(P, pdfjs, file('52f7f3f4')), r = P.analyzeLine(sc, null);
  ok([42, 74, 134].every(n => clean(r, n, '5/4')), '프론티어 대금 파트보(큰 오선) 42·74·134: 5/4'); }
{ const sc = await loadScoreCached(P, pdfjs, file('61c75dd1')), r = P.analyzeLine(sc, 0);
  ok([186, 187, 188, 189, 190, 191, 192].every(n => clean(r, n, '3/2')), '소나기 장고 186~192: 모두 3/2, 추정 경고 없음');
  ok(at(bar(r, 189), 'R', '5/4', '1/4') && at(bar(r, 191), 'R', '5/4', '1/4'), '소나기 장고 189·191 끝 ♩(아래 기둥)는 윗성부 5/4');
  ok(bar(r, 186).events.filter(e => e.voice === 'R').length === 3, '소나기 장고 186 윗성부 음 셋(아랫머리가 윗머리 기둥을 가져가지 않음)'); }
{ const sc = await loadScoreCached(P, pdfjs, file('2bc31eef')), so = P.analyzeLine(sc, 0), md = P.analyzeLine(sc, 17);
  ok(clean(so, 31, '3/2') && bar(so, 31).events[0] && String(bar(so, 31).events[0].t) === '1/16', '월광 소금 31: 3/2, 첫 음 1/16(겹친 8분쉼표를 세지 않음)');
  ok([81, 82, 83].every(n => clean(md, n, '1')) && at(bar(md, 82), 'L', '3/4', '1/4'), '월광 모듬북 81~83: 4/4, 82마디 아래 음 3/4(가운데 8분쉼표는 윗성부)'); }
console.log(bad ? `FAILED ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
