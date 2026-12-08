// 300번 악센트·점점 크게/작게 플랫 재생: opts.expr이 참이 아니면 악센트 음도 보통 음과 같은 세기, 꺾쇠(< >)는 무시하고 셈여림 글자만
// node test/flatexpr.mjs
const { renderPlan, dynLevelAt } = await import('../src/audio-engine.js');
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const fr = (n, d) => ({ n, d, v: n / d });
const dyn = [{ kind: 'mark', p0: 0, level: 0.5 }, { kind: 'hp', hp: true, dir: 1, p0: 0.25, p1: 1, target: null }];
const ev = (t, voice, line, extra = {}) => ({ t: fr(t, 4), dur: fr(1, 4), voice, line, pos: 4, ...extra });
const mk = () => [{ number: 1, barLen: fr(1, 1), timesig: [4, 4], kind: 'normal', warnings: [], events: [0, 1, 2, 3].flatMap(t => {
  const x = { accent: t === 2, dynL: dyn, dynOff: 0, lvl: dynLevelAt(dyn, t / 4) };
  return [ev(t, 'R', 'p', x), { ...ev(t, 'R', 'm', x), midis: [60] }]; }) }];
const base = { tempoRows: [{ start: 1, bpm: 60, unit: 'q' }], speed: 1, sounds: { 'p:R': '꽹과리', 'm:R': 'daegeum' }, melodic: { m: 'daegeum' }, useLvl: true, dyn };
const run = o => { const pl = renderPlan(mk(), [0], { ...base, ...o }); return { h: pl.hits.filter(h => h[1] !== '클릭' && h[1] !== '클릭강'), n: pl.notes }; };
const near = (a, b) => Math.abs(a - b) < 1e-9;
const flat = run({}), ex = run({ expr: true });
console.log('    flat 타악', flat.h.map(h => h[1] + ' ' + h[2].toFixed(3)).join(' | '));
console.log('    flat 선율', flat.n.map(n => n.gain.toFixed(3)).join(' '));
console.log('    expr 타악', ex.h.map(h => h[1] + ' ' + h[2].toFixed(3)).join(' | '));
console.log('    expr 선율', ex.n.map(n => n.gain.toFixed(3)).join(' '));
ok(flat.h.every(h => h[1] === '꽹과리' && near(h[2], flat.h[0][2])), '끔: 타악 네 음 모두 같은 세기, 악센트 음도 꽹과리(꽹과리길게 아님)');
ok(flat.n.every(n => near(n.gain, flat.n[0].gain)), '끔: 선율 네 음 모두 같은 세기(꺾쇠 < 무시)');
ok(ex.h[2][1] === '꽹과리길게' && ex.h[2][2] > ex.h[1][2] * 1.3, '켬: 악센트 음은 꽹과리길게·세게');
ok(ex.n[3].gain > ex.n[0].gain * 1.1, '켬: 꺾쇠 < 로 뒤 음이 더 큼');
console.log(bad ? `FAILED ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
