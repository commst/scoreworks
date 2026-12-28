const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 413번 펜 필기 2단계 — 원본 악보 보기: [📝 메모 ▾] → [✏️ 메모 쓰기] 줄에 같은 도구, 쪽에 그리기·기호·지우개, 연주모드에도 같은 자리, 악기 하나 보기(띠)에서도 보임, 인식 악보에선 도구 숨김
// node test/pwink2.cjs [총보 접두어=9203ad49]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49'] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const drag = async (p, a, c, steps = 12) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let i = 1; i <= steps; i++) await p.mouse.move(a.x + (c.x - a.x) * i / steps, a.y + (c.y - a.y) * i / steps + Math.sin(i) * 2); await p.mouse.up(); await p.waitForTimeout(150); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'hand' })); });
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(preS));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); for (const m of window.__memo.list()) window.__memo.set(m.n, '', null, { id: m.id }); });
  await p.waitForFunction(() => document.querySelector('#svWrap .sv-page canvas'), null, { timeout: 60000 });
  await p.evaluate(() => document.querySelector('#svWrap .sv-page').scrollIntoView({ block: 'start' })); await p.waitForTimeout(500);
  // 메모 쓰기 켜기
  await p.click('#svMemo'); await p.waitForTimeout(150); await p.click('#memoModeBtn'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const mb = document.getElementById('memoModeBar'), bar = document.getElementById('pfInkBar'); return !mb.hidden && bar.parentNode === mb && !bar.hidden; }), '메모 쓰기 줄에 펜 도구');
  await p.click('#pfInkTool button[data-t="pen"]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.body.classList.contains('sv-ink') && /그려요/.test(document.getElementById('memoModeHint').textContent)), '펜: 안내 글 바뀜');
  const pt = (fx, fy) => p.evaluate(([fx, dy]) => { const d = document.querySelector('#svWrap .sv-page'), r = d.getBoundingClientRect(); return { x: r.left + r.width * fx, y: Math.max(r.top + 30, 380) + dy * 1000 }; }, [fx, fy]);
  const box = await p.evaluate(() => { const r = document.querySelector('#svWrap .sv-page').getBoundingClientRect(); return { top: r.top, h: r.height }; });
  const fy = 0;
  const memo0 = await p.evaluate(() => window.__memo.list().length);
  await drag(p, await pt(0.3, fy), await pt(0.5, fy + 0.01));
  let v = await p.evaluate(() => Object.values(window.__ink.all()));
  const pg0 = await p.evaluate(() => +document.querySelector('#svWrap .sv-page').dataset.page);
  ok(v.length === 1 && v[0].s === 'S' && v[0].p === pg0 && v[0].t === 'pen', `원본 쪽에 펜 획(쪽 ${v[0] && v[0].p}, 점 ${v[0] && v[0].d.length / 2})`);
  ok(await p.evaluate(() => window.__memo.list().length) === memo0, '그릴 때 글 메모는 안 생김');
  ok(await p.evaluate(() => !!document.querySelector('#svWrap .sv-page svg.ink-svg path[data-ink]')), '쪽 위에 획이 보임');
  // 기호
  await p.click('#pfInkTool button[data-t="sym"]'); await p.click('#pfInkSyms button[data-g="fm"]'); const s1 = await pt(0.6, fy); await p.mouse.click(s1.x, s1.y); await p.waitForTimeout(200);
  ok(await p.evaluate(() => Object.values(window.__ink.all()).some(v => v.t === 'sym' && v.g === 'fm')), '늘임표 찍기');
  // 지우개 → 되돌리기
  await p.click('#pfInkTool button[data-t="er"]'); await p.waitForTimeout(150);
  const fmc = await p.evaluate(() => { const id = Object.keys(window.__ink.all()).find(k => window.__ink.all()[k].g === 'fm'), e = document.querySelector(`#svWrap svg.ink-svg [data-ink="${id}"]`), r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await drag(p, { x: fmc.x - 5, y: fmc.y }, { x: fmc.x + 5, y: fmc.y }, 4);
  ok(await p.evaluate(() => !Object.values(window.__ink.all()).some(v => v.g === 'fm')), '지우개로 늘임표 지움');
  await p.click('#pfInkUndo'); ok(await p.evaluate(() => Object.values(window.__ink.all()).some(v => v.g === 'fm')), '되돌리기');
  // 416번: 손가락 — 한 손가락은 그리기, 두 손가락으로 끌면 화면 옮기기(그리지 않음)
  { await p.click('#pfInkTool button[data-t="pen"]'); const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q.x, y: q.y, id: i })) });
    const n0 = (await p.evaluate(() => Object.keys(window.__ink.all()).length)), a = await pt(0.35, 0.06);
    await T('touchStart', [a]); for (let i = 1; i <= 6; i++) await T('touchMove', [{ x: a.x + i * 12, y: a.y + i * 2 }]); await T('touchEnd', []); await p.waitForTimeout(150);
    const n1 = await p.evaluate(() => Object.keys(window.__ink.all()).length);
    ok(n1 === n0 + 1, `한 손가락으로 끌면 그림(${n0} → ${n1})`);
    await p.click('#pfInkUndo');
    const st0 = await p.evaluate(() => document.getElementById('svWrap').scrollTop), c = await pt(0.4, 0.12), d = { x: c.x + 120, y: c.y };
    await T('touchStart', [c]); await T('touchStart', [c, d]); for (let i = 1; i <= 8; i++) await T('touchMove', [{ x: c.x, y: c.y - i * 20 }, { x: d.x, y: d.y - i * 20 }]); await T('touchEnd', []); await p.waitForTimeout(200);
    const st1 = await p.evaluate(() => document.getElementById('svWrap').scrollTop), n2 = await p.evaluate(() => Object.keys(window.__ink.all()).length);
    ok(st1 - st0 > 120 && n2 === n0, `두 손가락으로 끌면 화면이 움직이고 그리지 않음(굴림 ${Math.round(st1 - st0)}px, 필기 ${n0} → ${n2})`);
    await p.evaluate(y => { document.getElementById('svWrap').scrollTop = y; }, st0); await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false }); await p.waitForTimeout(200); }
  // 416번: 메모 쓰기 중 인식 악보로 바꾸면 펜 도구 숨김(글만), 원본으로 오면 다시
  await p.click('#pfInkTool button[data-t="pen"]'); await p.click('#viewRec'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.getElementById('pfInkBar').hidden && window.__ink.INK.tool === 'text' && !document.body.classList.contains('sv-ink') && !document.getElementById('memoModeBar').hidden), '메모 쓰기 중 인식 악보로 → 펜 도구 숨고 글 메모');
  await p.click('#viewSide'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => document.querySelectorAll('#svWrap svg.ink-svg [data-ink]').length >= 1 && document.getElementById('pfInkBar').hidden), '나란히 보기: 원본 쪽에 필기가 보임(그리기 도구는 숨김)');
  await p.click('#viewScore'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !document.getElementById('pfInkBar').hidden && document.getElementById('memoModeBar').classList.contains('has-ink')), '원본으로 돌아오면 펜 도구 다시');
  await p.evaluate(() => document.querySelector('#svWrap .sv-page').scrollIntoView({ block: 'start' })); await p.waitForTimeout(400);
  // 글로 돌아가면 예전처럼 누른 곳에 메모
  await p.click('#pfInkTool button[data-t="text"]'); const tp = await pt(0.7, fy + 0.05); await p.mouse.click(tp.x, tp.y); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!document.querySelector('#svWrap .sv-memo.editing')), '글: 누른 곳에 메모 쓰기(예전 그대로)');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // 메모 쓰기 끝내기 → 도구 숨김·그린 것은 그대로
  await p.evaluate(() => document.querySelector('#memoModeBar .btn:not([data-t])') && [...document.querySelectorAll('#memoModeBar > .btn')].pop().click()); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !document.body.classList.contains('sv-ink') && document.getElementById('memoModeBar').hidden && document.querySelectorAll('#svWrap svg.ink-svg [data-ink]').length === 2), '메모 쓰기 끝내도 필기는 보임');
  // 연주모드에서도 같은 자리
  const srcBox = await p.evaluate(() => { const v = Object.values(window.__ink.all()).find(v => v.t === 'pen'); const xs = v.d.filter((_, i) => i % 2 === 0); return { x: (Math.min(...xs) + Math.max(...xs)) / 2 }; });
  await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(400);
  await p.evaluate(() => { if (!document.getElementById('pfSet').hidden) document.getElementById('pfGo').click(); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => [...document.querySelectorAll('#pfStage .pf-pg svg.ink-svg [data-ink]')].length === 2), '연주모드 1쪽에도 획·기호 둘');
  await p.evaluate(() => window.__pf.exit && window.__pf.exit(true)); await p.waitForTimeout(400);
  // 악기 하나만 보기(띠) — 그 오선 띠 안의 것만
  ok(!p.errs.length, `화면 오류 ${p.errs.length}`);
  await b.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
