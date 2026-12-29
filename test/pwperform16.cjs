const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 428번(사용자 12-29): 연주모드에 들어가면 마이크를 저절로 켜고 나가면 끔 · 마이크 허락 창이 전체 화면에 가려지지 않게(마이크를 먼저 묻고 끝난 뒤 전체 화면)
// node test/pwperform16.cjs [총보 접두어=9203ad49]   — getUserMedia·requestFullscreen·permissions.query를 바꿔 끼워 순서·켜짐·꺼짐을 봄
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49'] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, perf, vp) {
  const ctx = await b.newContext({ viewport: vp || { width: 1280, height: 800 }, ...(vp ? { isMobile: true, hasTouch: true } : {}), permissions: ['microphone'] }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => {
    localStorage.setItem('hapju-tips-test', '1'); if (o) localStorage.setItem('hapju-perform', JSON.stringify(o));
    const L = window.__L = { gum: [], fs: [], streams: [] }; window.__gumDelay = 0; window.__gumDeny = false; window.__perm = 'granted';
    const g0 = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = c => { const e = { t: performance.now(), done: null }; L.gum.push(e); const d = window.__gumDelay, deny = window.__gumDeny;
      return new Promise((res, rej) => setTimeout(() => { e.done = performance.now(); if (deny) rej(new DOMException('no', 'NotAllowedError')); else g0(c).then(s => { L.streams.push(s); res(s); }, rej); }, d)); };
    Element.prototype.requestFullscreen = function () { L.fs.push({ t: performance.now(), gumPending: L.gum.some(e => e.done == null), id: this.id }); return Promise.resolve(); };
    if (navigator.permissions) { const q0 = navigator.permissions.query.bind(navigator.permissions); navigator.permissions.query = d => d && d.name === 'microphone' ? Promise.resolve({ state: window.__perm }) : q0(d); }
  }, perf);
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(preS));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const enter = async p => { await p.evaluate(() => { window.__L.gum.length = 0; window.__L.fs.length = 0; window.__L.streams.length = 0; window.__pf.enter(); });
  await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); };
const L = p => p.evaluate(() => { const P = window.__pf.PF, x = window.__L; return { gum: x.gum.length, gumDone: x.gum.map(e => e.done != null), fs: x.fs.map(f => ({ pend: f.gumPending, dt: x.gum[0] ? f.t - x.gum[0].t : null })),
  live: x.streams.filter(s => s.getTracks().some(t => t.readyState === 'live')).length, streams: x.streams.length, mic: !!P.mic, st: P.mst, set: !document.getElementById('pfSet').hidden, tap: !document.getElementById('pfTap').hidden,
  toast: (document.getElementById('pfToast') || {}).textContent || '', fsLater: !!P.fsLater }; });
const waitMic = p => p.waitForFunction(() => window.__pf.PF.mic && window.__pf.PF.mst === 'tap', null, { timeout: 60000 }).catch(() => {});
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  // ① 설정해 둔 기기(소리 듣고): 들어가자마자 마이크 → 허락이 끝난 뒤 전체 화면 → '시작할 마디' · 나가면 꺼짐
  console.log('── ① 소리 듣고(설정해 둔 기기)');
  let p = await open(b, { v: 2, src: 'mic' });
  await p.evaluate(() => { window.__gumDelay = 300; }); await enter(p); await waitMic(p); let s = await L(p);
  ok(s.gum === 1, `들어갈 때 마이크를 한 번 물음(${s.gum}번)`);
  ok(s.fs.length === 1 && !s.fs[0].pend && s.fs[0].dt >= 290, `전체 화면은 마이크 허락이 끝난 뒤(${JSON.stringify(s.fs)})`);
  ok(s.mic && s.st === 'tap' && s.tap && s.live === 1, `마이크 켜짐 → '시작할 마디를 누르세요'(${s.st}, 카드 ${s.tap}, 살아 있는 마이크 ${s.live})`);
  await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(300); s = await L(p);
  ok(!s.mic && s.live === 0 && s.streams === 1, `나가면 마이크 꺼짐(살아 있는 마이크 ${s.live}/${s.streams})`);
  // 다시 들어가기 — 또 켜지고 또 꺼짐
  await p.evaluate(() => { window.__gumDelay = 0; }); await enter(p); await waitMic(p); s = await L(p);
  ok(s.gum === 1 && s.mic && s.live === 1, `다시 들어가면 다시 켜짐(${s.gum}번, ${s.live})`);
  ok(!/방문할 때마다/.test(s.toast), `이미 허락한 기기는 허락 안내 없음`);
  await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(300); s = await L(p); ok(s.live === 0, `다시 나가면 꺼짐(${s.live})`);
  // ② 허락 창을 처음 보는 기기: 안내 글 · 허락이 늦으면(5초) 전체 화면은 다음 누르기에 · 허락 기다리는 동안 누르기로는 전체 화면 안 함
  console.log('── ② 허락 창이 뜨는 기기(허락까지 5초)');
  await p.evaluate(() => { window.__gumDelay = 5000; window.__perm = 'prompt'; }); await enter(p); await p.waitForTimeout(400); s = await L(p);
  ok(s.fs.length === 0 && s.st === 'ask', `허락을 기다리는 동안 전체 화면으로 바꾸지 않음(${s.fs.length}번, ${s.st})`);
  ok(/방문할 때마다 허용/.test(s.toast), `안내: '${s.toast}'`);
  await p.mouse.click(640, 400); await p.waitForTimeout(200); s = await L(p); ok(s.fs.length === 0, `허락 전 화면 누르기로는 전체 화면 안 함(${s.fs.length})`);
  await waitMic(p); s = await L(p);
  ok(s.fs.length === 0 && s.fsLater && s.mic && s.st === 'tap', `허락이 늦으면 전체 화면은 미뤄 둠(${s.fs.length}, 미룸 ${s.fsLater}, ${s.st})`);
  await p.mouse.click(640, 400); await p.waitForTimeout(200); s = await L(p); ok(s.fs.length === 1 && !s.fsLater, `다음에 누르면 전체 화면(${s.fs.length})`);
  await p.mouse.click(640, 400); await p.waitForTimeout(200); s = await L(p); ok(s.fs.length === 1, `한 번만(${s.fs.length})`);
  await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(300); s = await L(p); ok(s.live === 0, `나가면 꺼짐(${s.live})`);
  // ③ 허락을 기다리는 동안 나가기 → 허락이 나중에 와도 마이크는 꺼짐
  console.log('── ③ 허락 전에 나가기');
  await p.evaluate(() => { window.__gumDelay = 2500; window.__perm = 'granted'; }); await enter(p); await p.waitForTimeout(300);
  await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(3200); s = await L(p);
  ok(s.streams === 1 && s.live === 0 && !s.mic && s.fs.length === 0, `늦게 온 허락의 마이크도 꺼짐 · 전체 화면 안 함(${s.live}/${s.streams}, 전체 화면 ${s.fs.length})`);
  // ④ 허락 안 함 → 오류 칩 · 전체 화면은 그대로
  console.log('── ④ 허락 안 함');
  await p.evaluate(() => { window.__gumDelay = 200; window.__gumDeny = true; }); await enter(p); await p.waitForTimeout(800); s = await L(p);
  ok(s.st === 'err' && s.fs.length === 1 && !s.mic, `오류 칩 '${s.st}' · 전체 화면 ${s.fs.length}`);
  await p.evaluate(() => window.__pf.exit(true)); await p.evaluate(() => { window.__gumDeny = false; });
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`); await p.context().close();
  // ⑤ 처음 쓰는 기기: 설정 창이 떠도 마이크는 들어갈 때 켬 · 설정 창 동안은 '시작할 마디' 카드 숨김 → [연주 시작] → 카드
  console.log('── ⑤ 처음 쓰는 기기(설정 창부터)');
  p = await open(b, null); await enter(p); await waitMic(p); s = await L(p);
  ok(s.set && s.gum === 1 && s.mic && s.live === 1 && !s.tap, `설정 창 + 마이크 켜짐(설정 ${s.set}, ${s.st}, 카드 ${s.tap})`);
  ok(s.fs.length === 1 && !s.fs[0].pend, `전체 화면은 허락 뒤(${JSON.stringify(s.fs)})`);
  await p.click('#pfGo').catch(() => p.evaluate(() => window.__pf.setOpen(false))); await p.waitForTimeout(300); s = await L(p);
  ok(!s.set && s.st === 'tap' && s.tap && s.gum === 1, `[연주 시작] → '시작할 마디를 누르세요'(마이크 다시 묻지 않음 ${s.gum})`);
  // 설정에서 직접 넘기기로 바꾸면 꺼짐
  await p.evaluate(() => window.__pf.setOpen(true)); await p.evaluate(() => document.querySelector('#pfSrc button[data-src="hand"]').click()); await p.waitForTimeout(300); s = await L(p);
  ok(!s.mic && s.live === 0, `직접 넘기기로 바꾸면 꺼짐(${s.live})`);
  await p.evaluate(() => window.__pf.exit(true)); ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`); await p.context().close();
  // ⑥ 직접 넘기기 기기: 마이크를 묻지 않고 전체 화면은 바로
  console.log('── ⑥ 직접 넘기기');
  p = await open(b, { v: 2, src: 'hand' }); await enter(p); await p.waitForTimeout(400); s = await L(p);
  ok(s.gum === 0 && s.fs.length === 1 && !s.mic, `마이크 안 물음(${s.gum}) · 전체 화면 바로(${s.fs.length})`);
  await p.evaluate(() => window.__pf.exit(true)); ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await p.context().close();
  // ⑦ 429번: 설정 창 맨 위 '소리 듣고 따라가기 / 악보만 보기' 큰 두 칸 — 악보만 보기 = 마이크 없이 누르기·페달로 넘기기·확대·메모
  console.log('── ⑦ 소리 듣고 따라가기 / 악보만 보기');
  p = await open(b, null); await enter(p); await waitMic(p);
  const ui = () => p.evaluate(() => { const q = s => document.querySelector(s), r = e => e.getBoundingClientRect(), vis = id => { const e = document.getElementById(id); return !!e && !e.hidden && e.getClientRects().length > 0; };
    const m = q('#pfSrc [data-src="mic"]'), h = q('#pfSrc [data-src="hand"]'), mode = q('.pf-mode'), g = q('.pf-set-m');
    return { mic: m.getAttribute('aria-pressed'), hand: h.getAttribute('aria-pressed'), mr: r(m).toJSON(), hr: r(h).toJSON(), top: r(mode).top < r(g).top, w: document.getElementById('pfSet').scrollWidth <= innerWidth + 1,
      hear: vis('pfHearS'), rate: vis('pfRateS'), count: vis('pfCountS'), half: vis('pfHalfL'), turn: vis('pfTurnAt'), lvl: !document.getElementById('pfLvlF').hidden && vis('pfLvl2'), view: vis('pfView'), zoom: vis('pfZmS'), dark: vis('pfDark'),
      cols: [...document.querySelectorAll('.pf-set-m > .pf-col')].filter(c => !c.hidden).length, go: q('#pfGo').textContent.trim(), st: window.__pf.PF.mst, chip: document.getElementById('pfMicTxt').textContent, micOn: !!window.__pf.PF.mic }; });
  s = await ui(); await p.screenshot({ path: '/tmp/pf429-set.png' });
  ok(s.top && s.mic === 'true' && s.hand === 'false', `맨 위에 큰 두 칸, 처음은 소리 듣고 따라가기(${s.mic}/${s.hand})`);
  ok(Math.abs(s.mr.top - s.hr.top) < 2 && s.mr.height >= 80 && s.mr.width > 300, `두 칸이 나란히 크게(${Math.round(s.mr.width)}×${Math.round(s.mr.height)})`);
  ok(s.hear && s.rate && s.count && s.half && s.turn && s.lvl && s.go === '연주 시작', `소리 듣고: 듣기 칸·처음 빠르기·마이크 눈금 보임 · [${s.go}]`);
  await p.click('#pfSrc [data-src="hand"]'); await p.waitForTimeout(300); s = await ui();
  ok(s.hand === 'true' && s.mic === 'false' && !s.micOn, `악보만 보기를 누르면 마이크 꺼짐(${s.micOn})`);
  ok(!s.hear && !s.rate && !s.count && !s.half && !s.turn && !s.lvl && s.view && s.zoom && s.dark, `소리 칸·반쪽 먼저·넘기는 때·마이크 눈금 숨김 · 쪽 보기·확대·무대 보임`);
  ok(s.cols >= 1 && s.go === '악보 보기' && s.w, `남은 칸 ${s.cols}열 · [${s.go}] · 옆으로 넘치지 않음`);
  await p.click('#pfGo'); await p.waitForTimeout(400); s = await ui();
  ok(/악보만 보기/.test(s.chip) && !s.micOn, `아래 막대 상태 '${s.chip}' · 마이크 꺼짐`);
  const pg = () => p.evaluate(() => window.__pf.PF.view ? window.__pf.PF.view.slots[0].page : -1);
  const p0 = await pg(); await p.mouse.click(1200, 400); await p.waitForTimeout(400); const p1 = await pg(); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(400); const p2 = await pg();
  ok(p1 > p0 && p2 === p0, `오른쪽 누르기 = 다음 쪽(${p0}→${p1}), ← = 앞 쪽(${p2})`);
  const mk = await p.evaluate(() => document.querySelectorAll('#pfStage .pf-mk').length); ok(mk === 0, `마커 없음(${mk})`);
  await p.evaluate(() => window.__pf.zoom('width')); await p.waitForTimeout(800); const z = await p.evaluate(() => !!window.__pf.PF.Z); ok(z, `확대(폭 맞춤) 됨`);
  await p.evaluate(() => window.__pf.zoom('page')); await p.waitForTimeout(500);
  await p.evaluate(() => window.__pf.memo(true)); await p.waitForTimeout(300); const mm = await p.evaluate(() => !document.getElementById('pfMemoBar').hidden); ok(mm, `메모 쓰기 됨`);
  await p.evaluate(() => window.__pf.memo(false));
  // 다시 들어와도 악보만 보기 — 마이크 묻지 않음
  await p.evaluate(() => window.__pf.exit(true)); await enter(p); await p.waitForTimeout(500); s = await ui(); const g2 = await p.evaluate(() => window.__L.gum.length);
  ok(g2 === 0 && !s.micOn && /악보만 보기/.test(s.chip), `다시 들어와도 악보만 보기 · 마이크 안 물음(${g2})`);
  // 다시 소리 듣고로 → 칸이 돌아오고 마이크 켜짐
  await p.evaluate(() => window.__pf.setOpen(true)); await p.click('#pfSrc [data-src="mic"]'); await waitMic(p); s = await ui();
  ok(s.mic === 'true' && s.hear && s.lvl && s.go === '연주 시작' && s.micOn, `소리 듣고로 돌아오면 칸·마이크 다시(${s.micOn})`);
  await p.evaluate(() => window.__pf.exit(true)); ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`); await p.context().close();
  // 휴대폰 세로: 두 칸 나란히, 넘치지 않음
  console.log('── ⑧ 휴대폰 세로 설정 창');
  p = await open(b, null, { width: 390, height: 844 }); await enter(p); await waitMic(p); s = await ui();
  ok(Math.abs(s.mr.top - s.hr.top) < 2 && s.mr.right <= s.hr.left && s.hr.right <= 390 && s.w, `두 칸 나란히·넘치지 않음(${Math.round(s.mr.width)}·${Math.round(s.hr.width)}px)`);
  await p.screenshot({ path: '/tmp/pf429-phone.png' });
  await p.evaluate(() => window.__pf.exit(true)); ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`); await p.context().close();
  await b.close(); console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
