// 452번 재발 막기: 재생 계획(renderPlan) — 늘임표에서 앞 마디부터 이어 온 음·굴림, 박자표와 맞지 않는 빠르기 기준 음표의 메트로놈·카운트인, 두 성부가 함께 치는 같은 음, 마디 끝을 넘은 음
// node test/plan452.mjs (PDF 필요 없음)
import { renderPlan, bukRefOf } from '../src/audio-engine.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const F = v => ({ v }), ev = (t, d, midis, x) => ({ voice: 'R', t: F(t), dur: F(d), midis, line: 'a', ...x }), bar = (number, events, x) => ({ number, barLen: F(1), timesig: [4, 4], events, warnings: [], ...x });
const plan = (bars, o = {}, order) => renderPlan(bars, order || bars.map((_, i) => i), { tempoRows: [{ start: 1, unit: 'q', bpm: 60 }], speed: 1, sounds: { 'b:R': '북', 'b:L': '북' }, melodic: { a: { inst: 'piri', oct: 0 } }, lineGain: {}, human: false, ...o });
const near = (a, b, e = 0.02) => Math.abs(a - b) < e, clicks = (p, a, z) => p.hits.filter(h => /^클릭/.test(h[1]) && h[0] >= a - 1e-6 && h[0] < z - 1e-6).map(h => +(h[0] - a).toFixed(3));
// ① 늘임표: 앞 마디에서 붙임줄로 이어 온 음(4+4초)이 2박(2초) 늘어나고, 다음 마디로 이어지는 붙임줄도 새로 치지 않음
let p = plan([bar(1, [ev(0, 1, [72]), ev(0, 1, [60])]), bar(2, [ev(0, 1, [72], { tie: true }), ev(0, .5, [62]), ev(.5, .5, [64])], { fermata: true }), bar(3, [ev(0, .5, [72], { tie: true })])]);
let n = p.notes.filter(x => x.midis[0] === 72); ok(n.length === 1 && near(n[0].dur, 12), `늘임표에서 이어 온 음이 끊기지 않음(음 ${n.length}개, ${n[0].dur.toFixed(2)}초)`);
ok(near(p.notes.find(x => x.midis[0] === 64).dur, 4) && near(p.notes.find(x => x.midis[0] === 62).dur, 2) && near(p.notes.find(x => x.midis[0] === 60).dur, 4), '그 마디 끝 음만 늘고, 앞에서 끝난 음은 그대로');
p = plan([bar(1, [ev(0, 1, null, { line: 'b', roll: true })], { fermata: true }), bar(2, [])]); ok(near(p.hits[0][4].roll, 6), `타악 굴림도 늘임표만큼(${p.hits[0][4].roll.toFixed(2)}초)`);
p = plan([bar(1, [ev(0, 1, [72])], { fermata: true }), bar(2, [])], { fermata: 0 }); ok(near(p.notes[0].dur, 4), '늘임표 0박이면 늘이지 않음');
// ② 메트로놈: ♩. 빠르기가 이어지는 4/4는 4번, ♩로 적힌 12/8은 4번, 5/8(♩.)은 예전처럼 3+2
const met = (ts, unit) => { const L = ts[0] / ts[1], q = plan([bar(1, [], { timesig: ts, barLen: F(L) })], { metronome: true, tempoRows: [{ start: 1, unit, bpm: 60 }] }); return clicks(q, 0.3, 99); };
const w = { q: 4, dq: 8 / 3, h: 2, e: 8 }, same = (a, b) => a.length === b.length && a.every((x, i) => near(x, b[i]));
ok(same(met([4, 4], 'dq'), [0, .25, .5, .75].map(x => x * w.dq)), '4/4에 ♩. 빠르기: 4분음표마다 네 번'); ok(same(met([6, 4], 'dq'), [0, 1, 2, 3, 4, 5].map(x => x / 4 * w.dq)), '6/4에 ♩. 빠르기: 여섯 번');
ok(same(met([12, 8], 'q'), [0, .375, .75, 1.125].map(x => x * w.q)), '12/8에 ♩ 빠르기: 점4분음표마다 네 번'); ok(same(met([5, 8], 'dq'), [0, .375].map(x => x * w.dq)), '5/8은 그대로(3+2)');
ok(met([4, 4], 'q').length === 4 && met([6, 8], 'dq').length === 2 && met([4, 4], 'h').length === 2 && met([4, 4], 'e').length === 8 && met([10, 8], 'q').length === 5, '맞는 박자는 예전 그대로');
// ③ 카운트인: 보통은 박자표 한 마디, 못갖춘마디(1박)는 세 박 뒤, 3박짜리 못갖춘마디는 한 마디 + 한 박, 길게 읽은 자유 박 마디는 한 마디만
const cin = L => { const q = plan([bar(1, [ev(0, L, [60])], { barLen: F(L) })], { countIn: true }); return [q.hits.filter(h => /^클릭/.test(h[1])).map(h => h[1] === '클릭강' ? '강' : '약').join(''), q.t0 - 0.3]; };
ok(cin(1)[0] === '강약약약' && near(cin(1)[1], 4), '카운트인 한 마디'); ok(cin(.25)[0] === '강약약' && near(cin(.25)[1], 3), '한 박 못갖춘마디: 하나 둘 셋 뒤 들어감');
ok(cin(.75)[0] === '강약약약강' && near(cin(.75)[1], 5), '세 박 못갖춘마디: 한 마디 + 한 박'); ok(cin(2.75)[0] === '강약약약' && near(cin(2.75)[1], 4), '자유 박으로 길게 읽은 마디: 한 마디만');
// ④ 두 성부가 같은 때 같은 높이: 한 번만(긴 쪽 길이), 화음 속 한 음만 길면 그 음은 긴 쪽이, 다른 높이·다른 때는 그대로
p = plan([bar(1, [ev(0, .25, [70]), ev(0, .5, [70], { voice: 'L' }), ev(.5, .25, [70]), ev(.5, .25, [65], { voice: 'L' })])], { human: true }); n = p.notes.filter(x => x.midis.includes(70)); ok(n.length === 2 && near(n[0].dur, 2) && p.notes.length === 3, `두 성부 같은 음은 한 번(${n.length}개, 긴 쪽 ${n[0].dur.toFixed(2)}초)`);
p = plan([bar(1, [ev(0, .25, [60, 64]), ev(0, 1, [64], { voice: 'L' })])]); ok(p.notes.length === 2 && String(p.notes[0].midis) === '60' && near(p.notes[0].dur, 1) && near(p.notes[1].dur, 4), '화음 가운데 한 음만 긴 것은 그 음만 길게');
// ⑤ rit. 있는 곡에서 마디 끝을 넘은 음이 한 점에 몰리지 않음
p = plan([bar(1, [ev(1, .25, [60]), ev(1.25, .25, [62])]), bar(2, [])], { tempo: [{ kind: 'rit', p0: 5, p1: 6 }] }); ok(near(p.notes[1].t - p.notes[0].t, 1), '마디 끝을 넘은 음도 차례로');
// ⑥ 앞 마디에서 이어지는 굴림: 그 마디부터 들으면 새로 굴리고, 이어 들으면 한 번만
{ const B = [bar(1, [ev(0, 1, null, { line: 'b', roll: true, susX: 1 })]), bar(2, [ev(0, 1, null, { line: 'b', roll: true, tie: true })])]; ok(plan(B, {}, [1]).hits.length === 1 && plan(B).hits.length === 1, '굴림 중간 마디부터 들어도 소리 남'); }
{ const q = bukRefOf([bar(1, [ev(0, .25, null, { line: 'b', pos: 0 }), ev(.25, .25, null, { line: 'b', pos: 0 }), ev(.5, .25, null, { line: 'b', pos: -4 })])], { 'b:R': '북짧게', 'b:L': '북녹음' }, {}); ok(q.ref.b === 0, '모듬북 기본 자리(MIDI도 함께 씀)'); }
console.log(bad ? `FAILED ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
