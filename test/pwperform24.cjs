const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 446번: 연주모드 — 끝 마디 가운데에서 넘기기(두 쪽 보기도, 넘기는 때 설정을 따름, 기다리는 동안은 그대로) · 위 막대 [접기](저절로 안 나옴, ▾로 펴기, 기억, 설정 스위치) · 전체 화면이 풀리면 다음 손가락 누르기에 다시
// node test/pwperform24.cjs [그림 접두어] — 샘플: 프론티어 총보 9203ad49(한 쪽에 단 하나), 달빛항해 해금 d74e426b
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const shot = process.argv[2] || '', SM = __SWR + '/samples/', html = process.env.HTML || 'dist/index.html';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), errs = [];
  const open = async (pre, vp = { width: 820, height: 1180 }) => {
    const ctx = await b.newContext({ viewport: vp, hasTouch: true, permissions: ['microphone'] }), p = await ctx.newPage();
    p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
    await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'mic' })); });
    await p.goto('file://' + path.resolve(html)); await p.waitForFunction(() => window.__appReady === 'ok');
    const t = `/tmp/pick-${pre}-24-${vp.width}-${process.pid}.pdf`; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); await p.setInputFiles('#pdfInput', t);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800); fs.unlinkSync(t);
    await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.mst === 'tap' && window.__pf.PF.trk && !window.__pf.PF.refBusy, null, { timeout: 120000 });
    await p.evaluate(() => { const P = window.__pf.PF; P.mic.sp.onaudioprocess = null; P.mic.t = 1e15; }); return p;   // 가짜 마이크 삐 소리는 듣지 않음
  };
  const [w, t, h, m] = await Promise.all([open('9203ad49', { width: 1180, height: 820 }), open('9203ad49'), open('d74e426b'), open('d74e426b', { width: 360, height: 740 })]);
  // 1) 넘기는 때: 쪽 끝 마디에서 보이는 쪽
  const turn = (q, at, mst) => q.evaluate(([at, mst]) => { const P = window.__pf.PF, o = window.__pf.order(), R = P.V.rects; P.turnAt = at; P.mst = mst; P.hold = null; P.rest = null; const i = o.findIndex((k, j) => j > 3 && R[k] && R[o[j + 1]] && R[k].page !== R[o[j + 1]].page), r = {}; for (const f of [0, 0.45, 0.55, 0.9]) { window.__pf.setPos(i, f); r[f] = P.vkey; } window.__pf.setPos(i + 1, 0); r.n = P.vkey; r.p = R[o[i]].page; P.turnAt = 0.5; return r; }, [at, mst]);
  const a = await turn(w, 0.5, 'follow'), p0 = a.p, V = d => `${p0 + d},${p0 + d + 1}`; ok(a[0] === V(0) && a[0.45] === V(0) && a[0.55] === V(1) && a.n === V(1), `두 쪽 보기: 끝 마디 가운데에서 넘어가고 다음 마디에서 다시 바뀌지 않음(${a[0.45]} → ${a[0.55]} → ${a.n})`);
  const a2 = await turn(w, 0.85, 'follow'); ok(a2[0.55] === V(0) && a2[0.9] === V(1), "두 쪽 보기: '끝'으로 두면 끝에서"); const a3 = await turn(w, 0, 'wait'); ok(a3[0] === V(0) && a3[0.9] === V(0), '끝 마디를 눌러 기다리는 동안은 그 쪽 그대로');
  const c = await turn(t, 0.5, 'follow'); ok(c[0.45] === String(c.p) && c[0.55] === String(c.p + 1) && c.n === c[0.55], `한 쪽 보기(단 하나): 끝 마디 가운데에서(${c[0.45]} → ${c[0.55]})`);
  const last = await w.evaluate(() => { const P = window.__pf.PF, o = window.__pf.order(); P.mst = 'follow'; window.__pf.setPos(o.length - 1, 0.9); return P.vkey; }); ok(/^\d+(,\d+)?$/.test(last), `곡 끝 마디: 넘기지 않음(${last})`);
  // 2) 위 막대 접기
  const S = q => q.evaluate(() => { const v = e => { const x = document.getElementById(e), r = x.getBoundingClientRect(); return !x.hidden && getComputedStyle(x).display !== 'none' && r.width > 0; }, el = document.getElementById('pf'); return { bars: el.classList.contains('pf-bars'), tab: v('pfTab'), fold: window.__pf.PF.fold, sv: JSON.parse(localStorage.getItem('hapju-perform')).fold, top: getComputedStyle(document.getElementById('pfStage')).paddingTop }; });
  for (const [q, nm] of [[w, '가로'], [h, '세로'], [m, '휴대폰']]) {
    let s = await S(q); ok(!s.fold && !s.tab, nm + ': 처음에는 접지 않음'); await q.evaluate(() => { window.__pf.PF.mst = 'follow'; window.__pf.hold(true); }); s = await S(q); ok(s.bars, nm + ': 접지 않았으면 멈춤 때 위 막대가 나옴'); await q.waitForTimeout(350);
    if (shot) await q.screenshot({ path: `${shot}_${nm}_펴짐.png` });
    const fit = await q.evaluate(() => { const T = document.getElementById('pfTop').getBoundingClientRect(); return [...document.querySelectorAll('#pfTop .btn')].every(b => { const r = b.getBoundingClientRect(); return r.left >= T.left && r.right <= T.right + 1; }); }); ok(fit, nm + ': 단추가 위 막대 안에 다 들어감');
    await q.click('#pfFold'); s = await S(q); ok(!s.bars && s.fold && s.tab && s.sv === true, nm + ': [접기] → 바로 숨고 ▾만, 기억함');
    await q.evaluate(() => { window.__pf.hold(false); window.__pf.PF.mst = 'follow'; window.__pf.hold(true); }); s = await S(q); ok(!s.bars && s.tab, nm + ': 접었으면 멈춤 때 저절로 나오지 않음'); await q.waitForTimeout(300); if (shot) await q.screenshot({ path: `${shot}_${nm}_접음.png` });
    await q.click('#pfTab'); s = await S(q); ok(s.bars && !s.tab, nm + ': ▾ → 위 막대'); await q.waitForTimeout(3800); s = await S(q); ok(!s.bars && s.tab, nm + ': 3.5초 뒤 다시 접힘');
  }
  await h.evaluate(() => { window.__pf.PF.lock = true; document.getElementById('pf').classList.add('pf-lk'); }); ok(!(await S(h)).tab, '손 잠금: ▾ 숨김'); await h.evaluate(() => { window.__pf.PF.lock = false; document.getElementById('pf').classList.remove('pf-lk'); });
  await h.evaluate(() => window.__pf.setOpen(true)); ok(await h.evaluate(() => document.getElementById('pfFoldOn').checked), '설정 [위 막대 접어 두기] 켜짐'); await h.evaluate(() => { const c = document.getElementById('pfFoldOn'); c.checked = false; c.dispatchEvent(new Event('change')); window.__pf.setOpen(false); }); { const s = await S(h); ok(!s.fold && s.bars && !s.tab && s.sv === false, '설정에서 끄면 예전처럼'); }
  await w.evaluate(() => { window.__pf.exit(); }); await w.waitForTimeout(300); await w.evaluate(() => window.__pf.enter()); await w.waitForFunction(() => window.__pf.PF.mst === 'tap'); await w.waitForTimeout(300); { const s = await S(w); ok(s.fold && s.tab && !s.bars, '다시 들어와도 접힌 채'); }
  // 3) 전체 화면이 풀린 뒤: 다음 손가락 누르기에 다시(따라가는 중에는 그대로), 나가면 풀림
  const fz = await t.evaluate(async () => { window.__pfNoFs = 0; let n = 0, full = null; const el = document.getElementById('pf'), P = window.__pf.PF; Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => full }); el.requestFullscreen = () => { n++; full = el; document.dispatchEvent(new Event('fullscreenchange')); return Promise.resolve(); }; document.exitFullscreen = () => { full = null; document.dispatchEvent(new Event('fullscreenchange')); return Promise.resolve(); };
    const up = ty => document.getElementById('pfTitle').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: ty })), r = {}; full = el; document.dispatchEvent(new Event('fullscreenchange')); up('touch'); r.a = n; full = null; document.dispatchEvent(new Event('fullscreenchange')); P.mst = 'follow'; up('touch'); r.b = n; P.mst = 'tap'; up('mouse'); r.c = n; up('touch'); r.d = n; up('touch'); r.e = n; return r; });
  ok(fz.a === 0 && fz.b === 0 && fz.c === 0 && fz.d === 1 && fz.e === 1, '전체 화면이 풀리면 다음 손가락 누르기에 한 번 다시 ' + JSON.stringify(fz));
  ok(!errs.length, `화면 오류 ${errs.length}`); await b.close(); console.log(bad ? `== 실패 ${bad}` : '== 모두 통과'); process.exit(bad ? 1 : 0);
})();
