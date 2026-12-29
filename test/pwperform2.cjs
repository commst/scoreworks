const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 388번: 연주모드 화면 시험(마이크 없이) — 처음 쓰는 기기는 설정 창부터, 위 막대 한 줄, 지금 마디 마커(악기마다), 상태 칩·구석 점, 어두운 무대, 손 잠금, 자신 없으면 넘기지 않기, 페달 키 맞추기, 늦게 들어올 때 카드
// node test/pwperform2.cjs [총보 접두어=9203ad49] [파트보 접두어=52f7f3f4] [그림 접두어]
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', preP = '52f7f3f4', shot = ''] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, ctxo, pre) {
  const ctx = await b.newContext(ctxo); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); });
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(pre));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const bars = p => p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); });
const enter = async p => { const vis = await p.evaluate(() => { const b = document.getElementById('svPerform'); return !!(b && b.offsetParent); }); if (vis) await p.click('#svPerform'); else await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 30000 }); await p.waitForTimeout(300); };
(async () => {
  const b = await chromium.launch();
  // ── 총보 · PC: 처음 쓰는 기기
  let p = await open(b, { viewport: { width: 1280, height: 800 } }, preS);
  await enter(p);
  ok(await p.evaluate(() => !document.getElementById('pfSet').hidden), '처음 쓰는 기기는 설정 창부터');
  ok(await p.evaluate(() => window.__pf.PF.started && window.__pf.PF.src === 'mic' && ['ask', 'err', 'prep', 'tap'].includes(window.__pf.PF.mst)), '428번: 설정 창이 떠도 소리 듣고면 마이크를 들어갈 때 켬(사용자 12-29 — 이 시험은 마이크 없음)');
  ok(await p.evaluate(() => [...document.querySelectorAll('#pfHear input')].map(i => i.value)[0] === 'all' && document.querySelector('#pfHear .pf-rad.on input').value === 'all'), '총보: 듣기 기본 = 합주');
  ok(await p.evaluate(() => !!document.getElementById('pfHearOther') && document.getElementById('pfHearOther').options.length > 3), '총보: 다른 악기 혼자 연습 고르기 칸');
  if (shot) await p.screenshot({ path: shot + '_set.png' });
  // [직접]으로 고르고 시작(마이크 없이 화면만)
  await p.click('#pfSrc button[data-src="hand"]'); await p.click('#pfGo'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('pfSet').hidden && window.__pf.PF.started), '[연주 시작]으로 설정 창 닫힘');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('hapju-perform')).src === 'hand'), '설정 저장');
  const top = await p.evaluate(() => { const r = document.getElementById('pfTop').getBoundingClientRect(); return { h: r.height }; });
  ok(top.h <= 64, `위 막대 한 줄(높이 ${Math.round(top.h)}px)`);
  // 지금 마디(410번): 마디는 칠하지 않고 작은 쪽빛 ▼ 마커만(사용자 12-28), 자신 없음이면 흐리게
  // 412번(사용자 12-28 '마커는 마디 중앙, 총보는 각 악기마다'): 총보는 악기 오선마다 그 마디 가운데 바로 위에 하나씩
  await p.evaluate(() => { const P = window.__pf.PF; P.src = 'beat'; window.__pf.setPos(3, 0.5); });
  const hl = await p.evaluate(() => { const e = document.getElementById('pfHl'), cs = getComputedStyle(e), a = e.getBoundingClientRect(), P = window.__pf.PF, k = window.__pf.order()[P.pos.i], r = P.V.rects[k];
    const ms = [...e.querySelectorAll('.pf-mk')].map(x => { const b = x.getBoundingClientRect(), m = getComputedStyle(x); return { cx: b.left + b.width / 2, bot: b.bottom, w: b.width, h: b.height, c: m.borderTopColor, op: m.opacity }; });
    const keys = new Set(); for (const id of window.__st.lineIds) keys.add(id);
    return { hid: e.hidden, bg: cs.backgroundColor, ol: cs.outlineStyle, bw: a.width, cx: a.left + a.width / 2, ms, mk: r.mk.length, staves: new Set(r.mk.map(m => m.y)).size, lines: window.__st.lineIds.length }; });
  ok(!hl.hid && /rgba\(0, 0, 0, 0\)|transparent/.test(hl.bg) && hl.ol === 'none', `지금 마디 = 칠하지 않음(${hl.bg})`);
  ok(hl.ms.length >= 10 && hl.ms.length === hl.mk && hl.staves === hl.mk, `총보: 악기 오선마다 마커(${hl.ms.length}개, 줄 ${hl.lines})`);
  ok(hl.ms.every(m => /rgb\(52, 70, 168\)/.test(m.c) && m.w <= 14.5 && m.h <= 10.5 && m.op === '1'), `작은 쪽빛 마커(${hl.ms[0] && hl.ms[0].w.toFixed(1)}×${hl.ms[0] && hl.ms[0].h.toFixed(1)}px)`);
  // 427번(사용자 12-29 '마커를 휙휙 움직이지 말고 마디 따라 템포에 맞춰 천천히, 끊어지지 않게'): 마디 안을 시간 비율(f)대로 지나감 — 첫 박 자리 ~ 마디선 앞
  const mkAt = () => p.evaluate(() => { const e = document.getElementById('pfHl'), a = e.getBoundingClientRect(), P = window.__pf.PF, r = P.V.rects[window.__pf.order()[P.pos.i]], W = r.x1 - r.x0;
    return [...e.querySelectorAll('.pf-mk')].map((x, j) => { const b = x.getBoundingClientRect(), m = r.mk[j]; return { cx: b.left + b.width / 2, ex: a.left + (m.xa + (m.xb - m.xa) * Math.min(1, P.pos.f) - r.x0) / W * a.width, a: a.left + (m.xa - r.x0) / W * a.width, b: a.left + (m.xb - r.x0) / W * a.width }; }); });
  await p.waitForTimeout(250); let mk5 = await mkAt();
  ok(mk5.every(m => Math.abs(m.cx - m.ex) < 2 && m.cx > m.a + 4 && m.cx < m.b - 4), `f 0.5 → 마커가 마디 안 첫 박 ~ 마디선 사이 가운데(어긋남 최대 ${Math.max(...mk5.map(m => Math.abs(m.cx - m.ex))).toFixed(1)}px, 마디 폭 ${Math.round(hl.bw)}px)`);
  await p.evaluate(() => window.__pf.setPos(3, 0.1)); await p.waitForTimeout(250); const mk1 = await mkAt();
  await p.evaluate(() => window.__pf.setPos(3, 0.55)); await p.waitForTimeout(40); const mkMid = await mkAt(); await p.waitForTimeout(250); const mk9 = await mkAt();
  ok(mk1.every((m, j) => mk9[j].cx - m.cx > (m.b - m.a) * 0.35 && Math.abs(m.cx - m.ex) < 2), `f 0.1 → 0.55: 모든 오선 마커가 함께 오른쪽으로(${Math.round(mk1[0].cx)} → ${Math.round(mk9[0].cx)}px)`);
  ok(mk1.every((m, j) => mkMid[j].cx > m.cx + 1 && mkMid[j].cx < mk9[j].cx - 1), `같은 마디 안에서는 건너뛰지 않고 이어서 움직임(0.04초 뒤 ${Math.round(mkMid[0].cx)}px — 사이)`);
  await p.evaluate(() => window.__pf.setPos(4, 0)); await p.waitForTimeout(30); const mkN = await mkAt();
  ok(mkN.every(m => Math.abs(m.cx - m.ex) < 2), '다음 마디로 바뀌면 거꾸로 미끄러지지 않고 바로 그 마디 첫 박 자리');
  await p.evaluate(() => { const P = window.__pf.PF; P.src = 'hand'; window.__pf.setPos(3, 0.9); }); await p.waitForTimeout(250);
  const hm = await p.evaluate(() => { const e = document.getElementById('pfHl'), a = e.getBoundingClientRect(), P = window.__pf.PF, r = P.V.rects[window.__pf.order()[P.pos.i]]; return [...e.querySelectorAll('.pf-mk')].map((x, j) => { const b = x.getBoundingClientRect(); return Math.abs(b.left + b.width / 2 - (a.left + (r.mk[j].x - r.x0) / (r.x1 - r.x0) * a.width)); }); });
  ok(hm.every(d => d < 2), `직접 넘기기는 예전처럼 마디 가운데(412번 — 어긋남 최대 ${Math.max(...hm).toFixed(1)}px)`);
  await p.evaluate(() => { const P = window.__pf.PF; P.src = 'beat'; window.__pf.setPos(3, 0.5); }); await p.waitForTimeout(250);
  ok(hl.ms.every((m, i) => !i || m.bot - hl.ms[i - 1].bot > 4), '마커가 위에서 아래로 오선마다 따로');
  const shy = await p.evaluate(() => { const pf = document.getElementById('pf'), o = pf.dataset.st; pf.dataset.st = 'unsure'; const v = getComputedStyle(document.querySelector('#pfHl .pf-mk')).opacity; pf.dataset.st = o; return v; });
  ok(+shy < 0.5, `자신 없음이면 마커 흐리게(${shy})`);
  ok(await p.evaluate(() => /^\d+ \/ \d+마디$/.test(document.getElementById('pfPos').textContent)), '아래 막대에 지금 마디');   // 421번
  // 막대 숨기면 구석 점
  await p.waitForTimeout(3900);
  ok(await p.evaluate(() => !document.getElementById('pf').classList.contains('pf-bars') && !!document.getElementById('pfBar').offsetParent), '3.5초 뒤 위 막대 숨고 아래 막대는 그대로');
  // 417번: 보여 주는 자리가 소리로 뒤로 가거나 건너뛰지 않고 빠르기대로 가므로 자신 없어도 넘김('자신 없으면 넘기지 않기'는 뺌)
  const r1 = await p.evaluate(() => { const P = window.__pf.PF, o = window.__pf.order(); P.src = 'mic'; const v0 = P.vkey; window.__pf.status('unsure'); let far = o.length - 1; window.__pf.setPos(far, 0); const v1 = P.vkey; window.__pf.status('follow'); window.__pf.setPos(far, 0); const v2 = P.vkey; window.__pf.status('off'); P.src = 'hand'; window.__pf.setPos(0, 0); return { v0, v1, v2 }; });
  ok(r1.v1 !== r1.v0 && r1.v2 === r1.v1, `자신 없어도 보여 주는 자리대로 넘김(${r1.v0} → ${r1.v1} → ${r1.v2})`);
  // 상태 칩 색
  const chip = await p.evaluate(() => { window.__pf.status('follow'); const c = getComputedStyle(document.querySelector('#pfMic .pf-sd')).backgroundColor; window.__pf.status('off'); return c; });
  ok(/rgb\(60, 199, 154/.test(chip), `듣는 중 = 청록 점(${chip})`);   // 421번: 아래 막대 — 칩 바탕 대신 점 색
  // 페달 키 맞추기: Enter를 다음 쪽으로
  await bars(p); await p.click('#pfSetBtn'); await p.click('#pfKeyLearn'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape');
  ok(await p.evaluate(() => window.__pf.PF.keys.next[0] === 'Enter' && !window.__pf.PF.learn), '페달 키 맞추기(다음 쪽 = Enter)');
  await p.keyboard.press('PageDown'); ok(await p.evaluate(() => /PageDown 받음 · 다음 쪽/.test(document.getElementById('pfKeyTxt').textContent)), '설정 창에서 페달 누르면 받은 키 보여 줌');
  await p.click('#pfSetX');
  const pg0 = await p.evaluate(() => window.__pf.PF.vkey); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  ok(await p.evaluate(v => window.__pf.PF.vkey !== v, pg0), 'Enter(맞춘 키)로 쪽 넘김');
  // 어두운 무대
  await bars(p); await p.click('#pfSetBtn'); await p.click('label:has(#pfDark)'); await p.click('label:has(#pfLockOn)'); await p.click('#pfSetX'); await p.waitForTimeout(300);
  const dk = await p.evaluate(() => ({ dark: document.getElementById('pf').classList.contains('dark'), f: getComputedStyle(document.querySelector('#pfStage .pf-cv')).filter, lock: !document.getElementById('pfLock').hidden }));
  ok(dk.dark && /sepia/.test(dk.f), '어두운 무대 보기(쪽 그림 sepia)'); ok(dk.lock, '손 잠금 표시');
  if (shot) { await p.evaluate(() => { document.getElementById('pf').classList.remove('pf-bars'); }); await p.screenshot({ path: shot + '_dark.png' }); }
  // 손 잠금: 가운데 누르기는 막대를 보이지 않음, 양옆은 넘김
  await p.evaluate(() => window.__pf.PF.hideT && clearTimeout(window.__pf.PF.hideT)); await p.evaluate(() => document.getElementById('pf').classList.remove('pf-bars'));
  await p.mouse.click(640, 400); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !document.getElementById('pf').classList.contains('pf-bars')), '손 잠금: 가운데 누르기 무시');
  await p.evaluate(() => window.__pf.turn(-1)); const pg1 = await p.evaluate(() => window.__pf.PF.vkey); await p.mouse.click(1250, 400); await p.waitForTimeout(150);
  ok(await p.evaluate(v => window.__pf.PF.vkey !== v, pg1), '손 잠금: 오른쪽 누르기는 넘김');
  await p.click('#pfLock'); ok(await p.evaluate(() => document.getElementById('pf').classList.contains('pf-bars')), '[손 잠금] 단추로 막대 보임');
  await p.evaluate(() => window.__pf.exit());
  // 다시 들어가면 설정 창 없이 바로
  await enter(p); ok(await p.evaluate(() => document.getElementById('pfSet').hidden && window.__pf.PF.dark && window.__pf.PF.lock), '두 번째부터는 저장한 설정으로 바로');
  await p.evaluate(() => window.__pf.exit()); const e1 = p.errs.length; await p.context().close();
  // ── 파트보 · 아이패드: 늦게 들어올 때 카드
  p = await open(b, { ...devices['iPad Pro 11'] }, preP);
  await p.evaluate(() => localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'hand' })));
  await enter(p);
  ok(await p.evaluate(() => document.querySelectorAll('#pfHear input').length === 1 && /파트보만/.test(document.getElementById('pfHearNote').textContent)), '파트보: 듣기는 그 악기 + 합주 안내');
  const w = await p.evaluate(() => { const P = window.__pf.PF; P.src = 'mic'; window.__pf.setPos(0, 0); window.__pf.status('wait'); const c = document.getElementById('pfWait'); return { on: !c.hidden, n: document.getElementById('pfWaitN').textContent, t: document.getElementById('pfWaitT').textContent, j: document.getElementById('pfJump').textContent }; });
  ok(w.on && /마디 남음/.test(w.n) && /마디부터예요/.test(w.t), `늦게 들어올 때 카드: ${w.n} · ${w.t} · [${w.j}]`);
  if (shot) await p.screenshot({ path: shot + '_wait.png' });
  await p.click('#pfCount'); ok(await p.evaluate(() => document.getElementById('pfWait').hidden && window.__pf.PF.count), '[쉬는 마디 세기]로 카드 닫히고 세기');
  await p.evaluate(() => { window.__pf.PF.src = 'hand'; window.__pf.status('off'); window.__pf.exit(); });
  ok(e1 + p.errs.length === 0, `화면 오류 ${e1 + p.errs.length}`);
  await b.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
