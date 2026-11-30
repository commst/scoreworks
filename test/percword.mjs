const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 251번 타악 시험 전용(악보 전체를 열지 않고 고친 곳만): ① 악보 글자로 바뀌는 타악 소리(앱 percWordMarks) — 젬베 글자, 장구·꽹과리·북 줄의
// 특수 악기(윈드벨·트라이앵글·젬베)가 글자 없이 주인 악기로 돌아오는 곳 ② 타악 붙임줄 — 줄 아래에 그린 꽹과리 붙임줄, 장고 줄 옆을 지나는
// 아래 소금 줄 붙임줄을 장고 것으로 읽지 않기, 마디를 넘는 굴림 붙임줄(susX)
// node test/percword.mjs   (샘플: 미락흘 총보 5b2e1f54·꽹과리 c0b6c20d, 소나기 총보 61c75dd1, 프론티어 모듬북 5572839c, 프론티어 총보 363ca361)
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import('../src/score-parser.js');
const src = fs.readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
const sl = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('앱 코드에서 못 찾음: ' + a); return src.slice(i, j); };
const { percWordSound, percWordMarks, percDefaults } = new Function(
  sl('const PERC_NAME = ', 'function percSndMap(') + sl('function percDefaults(', 'function defaultCfg(') + '; return { percWordSound, percWordMarks, percDefaults };')();
const SAMPLES = process.env.SAMPLES || __SWR + '/samples';
const file = pre => { const f = fs.readdirSync(SAMPLES).find(x => x.startsWith(pre) && x.endsWith('.pdf')); if (!f) throw new Error('샘플 없음: ' + pre); return SAMPLES + '/' + f; };
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const load = async pre => loadScoreCached(P, pdfjs, file(pre));
const lineRes = (sc, i) => P.analyzeLine(sc, sc.lines.length ? i : null);
// percSndMap과 같은 방식으로 음마다 소리(null = 줄 설정)
function sounds(r, label) {
  const mk = percWordMarks(r, percDefaults(label)).map(x => [x[1], x[2], x[0]]).sort((a, b) => a[0] - b[0]);
  const at = (num, voice) => {
    const bi = r.bars.findIndex(b => b.number === num), b = r.bars[bi];
    return b.events.filter(e => !voice || e.voice === voice).map(e => { const p = bi + e.t.v / b.barLen.v; let s = null; for (const [q, snd, v] of mk) if (q <= p && (v === '*' || v === e.voice)) s = snd; return s; });
  };
  return at;
}
const all = (arr, v) => arr.length > 0 && arr.every(x => x === v);

// ① 글자
ok(percWordSound('젬배') && percWordSound('젬배')[0] === '봉고', "'젬배'(악보 오타) → 봉고 소리");
ok(percWordSound('잼베') && percWordSound('잼베')[0] === '봉고', "'잼베' → 봉고 소리");
ok(percDefaults('꽹과리 / 젬베 / triangle')[0] === '꽹과리', "줄 이름 '꽹과리 / 젬베 / triangle'은 꽹과리");

{ // 미락흘 총보: 6 장구 / windbell., 7 꽹과리 / 젬베 / triangle, 8 Cymbals / windbell / 징 / 대북
  const sc = await load('5b2e1f54');
  const jg = sounds(lineRes(sc, 6), sc.lines[6].label);
  ok(all(jg(150), '윈드차임'), '장구 줄 150마디 windbell → 윈드차임');
  ok(all(jg(153), null) && all(jg(154), null), '장구 줄 153마디부터 장구(줄 설정)로 돌아옴 — 글자 없음');
  ok(all(jg(77), '윈드차임') && all(jg(92), null), '장구 줄 77 windbell, 92 장구 글자');
  const kg = sounds(lineRes(sc, 7), sc.lines[7].label);
  ok(all(kg(53), '봉고') && all(kg(76), '봉고'), "꽹과리 줄 53~76마디 '젬배' → 봉고");
  ok(all(kg(77), null), '꽹과리 줄 77마디 꽹과리로 돌아옴(음 자리가 바뀜)');
  ok(all(kg(93), '트라이앵글') && all(kg(99), '트라이앵글'), '꽹과리 줄 93~100 트라이앵글(같은 자리 — 쉼 뒤에도 그대로)');
  ok(all(kg(105), null), '꽹과리 줄 105마디 꽹과리 글자');
  const cy = sounds(lineRes(sc, 8), sc.lines[8].label);
  ok(all(cy(8), '심벌') && all(cy(92), '북짧게') || all(cy(92), '북녹음') || cy(92).every(x => /북/.test(x || '')), '심벌·대북 줄은 예전대로(주인 악기 줄이 아님)');
  // ② 꽹과리 줄 붙임줄
  const r7 = lineRes(sc, 7), b151 = r7.bars.find(b => b.number === 151);
  ok(b151.events.length === 2 && b151.events[1].sus && String(b151.events[1].sus) === '5/8', '꽹과리 줄 151마디 ♩⌒♩. 뒷음을 치지 않음');
}
{ // 미락흘 꽹과리 파트보: 줄 아래에 그린 붙임줄
  const sc = await load('c0b6c20d'), r = lineRes(sc, 0);
  for (const n of [151, 153]) { const b = r.bars.find(x => x.number === n); ok(b.events.length === 2 && String(b.events[1].sus) === '5/8', `꽹과리 파트보 ${n}마디 붙임줄`); }
  const kg = sounds(r, sc.partName || '꽹과리 젬베');
  ok(all(kg(53), '봉고') && all(kg(77), null), "꽹과리 파트보 52마디 끝 '젬배' → 53마디부터 봉고, 77마디 꽹과리");
}
{ // 소나기 총보 장고: 아래 소금 줄 붙임줄(덧줄 위 음)을 장고 붙임줄로 읽지 않기
  const sc = await load('61c75dd1'), r = lineRes(sc, 0);
  const sus = n => r.bars.find(b => b.number === n).events.filter(e => e.sus).length;
  ok([93, 97, 98, 105, 192].every(n => sus(n) === 0), '장고 93·97·98·105·192마디: 소금 붙임줄로 장고 음을 빼지 않음');
  ok(r.bars.find(b => b.number === 93).events.length === 10, '장고 93마디 음 10개(92마디와 같은 장단)');
  ok(sus(133) === 2 && sus(134) === 2, '장고 133·134마디 진짜 붙임줄은 그대로');
}
{ // 마디를 넘는 굴림 붙임줄: 프론티어 모듬북 102 ⌒ 103
  const sc = await load('5572839c'), r = lineRes(sc, 0);
  const e = r.bars.find(b => b.number === 102).events[0];
  ok(e.roll && Math.abs((e.susX || 0) - 1.25) < 1e-9, '모듬북 102마디 굴림이 103마디 끝까지(susX 5/4)');
  ok(r.bars.find(b => b.number === 103).events.length === 0, '모듬북 103마디는 다시 치지 않음');
}
{ // 프론티어 총보 대고: 음 ⌒ 꾸밈음은 붙임줄이 아님
  const sc = await load('363ca361'), r = lineRes(sc, 14);
  ok(r.bars.find(b => b.number === 83).events.length === 4, '대고 83마디 ♩⌒(꾸밈음)♩ — 네 음 모두 침');
}
console.log(bad ? `FAILED ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
