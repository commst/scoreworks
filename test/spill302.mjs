const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 302번 남은 잘림 마디(앱처럼 줄 맞춰 읽은 결과로 봄): ① 덧줄 음이 이웃 오선 바깥 줄 안쪽에 겹친 것의 주인(소나기 소금·대금 244·238·240)
// ② 두 오선 기둥이 하나로 이어진 것(대금·대아쟁 228, 소아쟁 145·228) ③ 좁은 겹 꼬리(피리 태평소 218·223)
// ④ 짐작한 성부·넘친 마디의 앞 음 없는 음을 다른 줄 자리로(달빛항해 가야금 윗줄 51·75, 월광 가야금 윗줄 199·201)
// ⑤ 박 되풀이 빗금의 한 박(앞 쉼표가 다른 성부로 나뉨 — 월광 가야금 윗줄 46) ⑥ 꾸밈음이 점을 가져감(월광 소금 17·대금 143)
// ⑦ 줄 맞춰 읽을 때 마디 안 붙임줄 길이를 살림(월광 소금 17·대금 30)
// node test/spill302.mjs   (샘플: 소나기 61c75dd1·피리 태평소 6e27980d, 달빛항해 6a8c363c, 월광 2bc31eef)
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import(process.env.PARSER || "../src/score-parser.js");
const SAMPLES = process.env.SAMPLES || __SWR + '/samples';
const file = pre => SAMPLES + '/' + fs.readdirSync(SAMPLES).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
// 앱의 alignRaw처럼: 큰보표 짝 맞추기 + 경고 있는 줄은 다른 줄 자리로 다시 읽기(월광은 숨은 쉼표도)
const NEED = /박자보다 김|마디 길이를 넘음|마디선이 보이지 않아/;
const app = (sc, short) => { const raw = sc.lines.map((l, k) => P.analyzeLine(sc, k));
  return i => { let r = raw[i]; const L = sc.lines[i], pid = /\(윗줄\)/.test(L.label || '') ? i + 1 : /\(아랫줄\)/.test(L.label || '') ? i - 1 : null;
    if (pid != null && sc.lines[pid] && sc.lines[pid].name === L.name) r = P.alignCrossStaff(r, raw[pid]);
    if (r.bars.some(b => b.warnings.some(w => NEED.test(w) || (short && /쉼표 일부 숨김/.test(w))))) r = P.alignToSystem(r, raw.filter((x, k) => k !== i), { short });
    return r; }; };
const bar = (r, n) => r.bars.find(b => b.number === n);
const fits = b => b && b.events.every(e => !e.t.add(e.dur).gt(b.barLen)) && !b.warnings.some(w => /넘음|박자보다 김/.test(w));
const len = (b, s) => b && String(b.barLen) === s && fits(b);
const ev = (b, v, t, d, m) => b && b.events.some(e => (!v || e.voice === v) && String(e.t) === t && String(e.dur) === d && (m == null || String((e.midis || []).slice().sort((p, q) => p - q)) === m));
{ const sc = await loadScoreCached(P, pdfjs, file('61c75dd1')), A = app(sc, false);
  const so = A(1), dg = A(2), sa = A(6), da = A(7);
  ok(len(bar(so, 244), '3/2') && bar(so, 244).events.every(e => !e.midis || Math.min(...e.midis) > 70), '소나기 소금 244: 3/2, 대금 덧줄 음(G6)을 소금 맨 아랫줄로 읽지 않음');
  ok(len(bar(dg, 244), '3/2') && ev(bar(dg, 244), null, '5/8', '1/8', '82,89'), '소나기 대금 244: 3/2, 5/8에 ♪ 화음 B♭5·F6');
  ok([238, 240].every(n => bar(so, n).events.every(e => !e.midis || Math.min(...e.midis) > 70)), '소나기 소금 238·240: 대금 높은 음(G6·A♭6)을 소금 F4·G4로 읽지 않음');
  ok(len(bar(dg, 228), '3/2') && bar(dg, 228).events.filter(e => String(e.dur) === '1/8').length === 12, '소나기 대금 228: 3/2, ♪ 열둘');
  ok(len(bar(da, 228), '3/2') && ['0', '3/8', '3/4', '9/8'].every(t => ev(bar(da, 228), null, t, '3/8')), '소나기 대아쟁 228: ♩. 넷(소아쟁 기둥과 이어진 기둥을 나눔)');
  ok(len(bar(sa, 228), '3/2') && bar(sa, 228).events.some(e => e.midis && e.midis.includes(51)), '소나기 소아쟁 228: 3/2, E♭3 있음');
  ok(len(bar(sa, 145), '3/2') && ev(bar(sa, 145), null, '11/8', '1/16', '55') && ev(bar(sa, 145), null, '23/16', '1/16', '58'), '소나기 소아쟁 145: 3/2, 끝 G3·B♭3 16분음표'); }
{ const sc = await loadScoreCached(P, pdfjs, file('6e27980d')), r = P.analyzeLine(sc, 0);
  ok(len(bar(r, 218), '3/2') && ev(bar(r, 218), null, '11/8', '1/16') && ev(bar(r, 218), null, '23/16', '1/16'), '소나기 피리 태평소 218: 3/2, 끝 16분음표 둘(좁은 겹 꼬리)');
  ok(len(bar(r, 223), '3/2') && ev(bar(r, 223), null, '5/8', '1/16') && ev(bar(r, 223), null, '23/16', '1/16'), '소나기 피리 태평소 223: 3/2'); }
{ const sc = await loadScoreCached(P, pdfjs, file('6a8c363c')), r = app(sc, false)(6);
  ok([51, 75].every(n => len(bar(r, n), '5/4') && ev(bar(r, n), 'R', '1/2', '3/4', '75') && ev(bar(r, n), 'L', '1', '1/4', '58')), '달빛항해 가야금 윗줄 51·75: 5/4, E♭5 1/2·B♭3 1'); }
{ const sc = await loadScoreCached(P, pdfjs, file('2bc31eef')), A = app(sc, true), gy = A(9), so = A(0), dg = A(1);
  const b46 = bar(gy, 46);
  ok(len(b46, '3/2') && b46.events.length === 16 && ['1/16', '7/16', '13/16', '19/16'].every(t => ev(b46, 'R', t, '1/16', '60')), '월광 가야금 윗줄 46: 𝄿 C F A♭ C 묶음 넷(빗금 한 박 3/8)');
  ok(len(bar(gy, 199), '1') && String(bar(gy, 199).events[0].t) === '1/16' && bar(gy, 199).events.length === 15, '월광 가야금 윗줄 199: 첫 F5가 1/16(16분음표 열다섯)');
  ok(len(bar(gy, 201), '1') && ['1/4', '3/8', '3/4', '7/8'].every(t => ev(bar(gy, 201), 'R', t, '1/8')), '월광 가야금 윗줄 201: ♪ 넷이 1/4·3/8·3/4·7/8');
  const s17 = bar(so, 17), a17 = s17 && s17.events.find(e => e.midis && e.midis.includes(68));
  ok(len(s17, '3/2') && a17 && String(a17.dur) === '3/8' && String(a17.sus) === '5/8', '월광 소금 17: 3/2, 꾸밈음 뒤 A♭ ♩.(점) + 붙임줄 ♩ = 5/8');
  ok(len(bar(dg, 17), '3/2') && ev(bar(dg, 17), null, '9/8', '3/8', '65'), '월광 대금 17: 3/2, 꾸밈음 뒤 F ♩.');
  ok(ev(bar(dg, 143), null, '0', '3/4', '72'), '월광 대금 143: 꾸밈음 뒤 C 𝅗𝅥.');
  const c30 = bar(dg, 30) && bar(dg, 30).events.find(e => String(e.t) === '5/8');
  ok(c30 && String(c30.sus) === '5/16', '월광 대금 30: 줄 맞춰 읽어도 ♪⌒♪.(5/16) 그대로'); }
console.log(bad ? `FAILED ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
