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
  ok(all(kg(77), '봉고') && all(kg(92), '봉고'), '꽹과리 줄 77~92마디 젬배 그대로(300번 — 북 종류는 음 자리가 바뀌어도 그 악기, 사용자 12-08)');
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
  ok(all(kg(53), '봉고') && all(kg(77), '봉고') && all(kg(105), null), "꽹과리 파트보 52마디 끝 '젬배' → 53~92마디 봉고, 105마디 꽹과리");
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
// 300번(사용자 12-08): 채·주법 글자, 악기 안내 글, 글자 주인(쉬는 위 오선 → 음이 있는 아래 오선), 한 소리 악기 뒤 돌아오기
ok(percWordSound('<maracas stick>') === null && percWordSound('(maracas stick)') === null && percWordSound('w/ maracas stick') === null, "'maracas stick'(채 이름)은 악기 바꾸기 아님");
ok(percWordSound('(꽹가리채의 대 부분으로 연주)') === null, "'(꽹가리채의 대 부분으로 연주)'는 주법 — 악기 바꾸기 아님");
ok(percWordSound('피꽹') === null && percWordSound('61피꽹') === null, "'피꽹'(깨진 악기 안내 글)은 악기 이름 아님");
ok(percWordSound('대북')[0] === '북짧게' && percWordSound('공w/ Hard stick')[0] === '징' && percWordSound('Trgl.')[0] === '트라이앵글', "'대북'·'공w/ Hard stick'·'Trgl.'은 그대로 악기");
{ // 프론티어 총보(Sibelius): 장구 5, 꽹가리 6, Brasschime 7, 모듬북 8
  const sc = await load('9203ad49'), r5 = lineRes(sc, 5);
  ok(!(r5.marks.words || []).some(w => /꽹가리채/.test(w.text)) && (lineRes(sc, 6).marks.words || []).some(w => /꽹가리채/.test(w.text)), "121마디 '(꽹가리채의 대 부분으로 연주)'는 쉬는 장구 줄이 아니라 꽹가리 줄 글자");
  const jg = sounds(r5, sc.lines[5].label);
  ok(all(jg(128), null) && all(jg(170), null), '장구 줄 128~170마디 장구 소리(예전: 꽹과리)');
  const mb = sounds(lineRes(sc, 8), sc.lines[8].label);
  ok(all(mb(102), '심벌') && all(mb(115), null) && all(mb(117), null) && all(mb(144), null), '모듬북 102마디 cymbal 굴림 뒤 115마디 북 장단부터 줄 설정(예전: 144마디까지 심벌)');
}
{ // 달빛항해 총보: 12 장구, 13 OPEN SYMBAL, 17 북
  const sc = await load('5a5e4c8e');
  const jg = sounds(lineRes(sc, 12), sc.lines[12].label), cy = sounds(lineRes(sc, 13), sc.lines[13].label), bk = sounds(lineRes(sc, 17), sc.lines[17].label);
  ok(all(jg(69), null) && all(jg(100), null), "장구 줄은 끝까지 장구 — 65마디 '<꽹과리>'는 아래 OPEN SYMBAL 줄 글자");
  ok(all(cy(65), '꽹과리') && all(cy(74), '꽹과리'), "OPEN SYMBAL 줄 65마디 '<꽹과리>'부터 꽹과리");
  ok(all(bk(65), null) && all(bk(80), null), "북 줄 65·79마디 '<maracas stick>'은 북 그대로(예전: 카바사)");
}
ok(percWordSound('바바')[0] === '바라' && percWordSound('꽹꽹피')[0] === '꽹과리' && percWordSound('바이올린') === null, "깨진 글꼴 '바바'(바라)·'꽹꽹피'(꽹과리)는 첫 글자로 악기");
{ // 달빛항해 Score 판(글꼴 깨짐): 11 바라 / opencymbal / 꽹과리 / 공
  const sc = await load('6a8c363c'), br = sounds(lineRes(sc, 11), sc.lines[11].label);
  ok(all(br(1), '바라') && all(br(40), '바라') && all(br(41), '심벌') && all(br(65), null), "바라 줄 1~40마디 네모 칸 '바라'(깨져 '바바')는 바라(예전: 꽹과리), 41 open cymbal, 65 '꽹꽹피'(꽹과리)부터 줄 설정(꽹과리)");
}
console.log(bad ? `FAILED ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
