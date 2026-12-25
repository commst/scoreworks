const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 연습 번호 눈금(382번) 시험: NODE_PATH=… node test/pwrehmarks.cjs [phone]   (PRE= 연습 번호가 있는 악보, 기본 52271c34 — A 1 … N 136)
const { chromium, devices } = require('playwright'); const fs = require('fs'); const path = require('path');
const pre = process.env.PRE || '52271c34', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const mode = process.argv[2]; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => { const b = await chromium.launch(); const ctx = await b.newContext(mode === 'phone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1366, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', t); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 });
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); }); await p.waitForTimeout(500);
  const bar = () => p.evaluate(() => { const m = /(\d+)마디/.exec(document.getElementById('nowText').textContent); return m ? +m[1] : null; });
  const info = () => p.evaluate(() => {
    const box = document.getElementById('rehMarks'), rms = [...box.querySelectorAll('.rm')], tr = document.getElementById('track').getBoundingClientRect();
    return { shown: !box.hidden && box.getBoundingClientRect().width > 0, n: rms.length,
      labs: rms.filter(r => !r.classList.contains('nolab')).map(r => r.firstChild.textContent.trim()), on: (rms.find(r => r.classList.contains('on')) || { textContent: '' }).firstChild?.textContent.trim(), onL: ((rms.find(r => r.classList.contains('on')) || {}).firstChild || { firstChild: { textContent: '' } }).firstChild.textContent,
      xs: rms.map(r => r.getBoundingClientRect().left), tr: { l: tr.left, r: tr.right, top: tr.top },
      rowShown: getComputedStyle(document.getElementById('rehRow')).display !== 'none' && !document.getElementById('rehRow').hidden,
      play: document.getElementById('playBtn').getBoundingClientRect().top,
      pe: rms[0] ? getComputedStyle(rms[0].firstChild).pointerEvents : '' };
  });
  let I = await info();
  ok(I.shown && I.n >= 10, `눈금 ${I.n}개 보임`);
  ok(I.xs.every((x, i) => i === 0 || x > I.xs[i - 1]) && I.xs[0] >= I.tr.l - 1 && I.xs[I.n - 1] <= I.tr.r + 1, '눈금이 막대 안에 차례대로');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '가로 넘침 없음');
  const clickMark = async lab => p.evaluate(l => { const r = [...document.querySelectorAll('#rehMarks .rm')].find(r => r.firstChild.firstChild.textContent === l); r.firstChild.click(); }, lab);
  if (mode !== 'phone') {
    ok(!I.rowShown, 'PC: 번호 단추 줄은 숨김');
    ok(I.tr.top < I.play, 'PC: 진행 막대가 재생 단추 위 한 줄');
    ok(I.labs.length === I.n, 'PC: 글자 모두 보임 (' + I.labs.join(' ') + ')');
    ok(I.pe === 'auto', 'PC: 눈금 글자를 누를 수 있음');
    // 그 자리부터 재생
    await clickMark('C'); await p.waitForFunction(() => window.__st.playing, null, { timeout: 150000 }); await p.waitForTimeout(700);
    let b1 = await bar(); ok(b1 >= 25 && b1 <= 26, 'C 눌러 25마디부터 (' + b1 + ')');
    I = await info(); ok(I.onL === 'C', '지금 번호 C 노랑 (' + I.onL + ')');
    // 끌어서 D 눈금 근처(4px 옆)에 놓으면 D 첫 마디로
    const d = await p.evaluate(() => { const r = [...document.querySelectorAll('#rehMarks .rm')].find(r => r.firstChild.firstChild.textContent === 'D').getBoundingClientRect(), t = document.getElementById('track').getBoundingClientRect(); return { x: r.left, y: t.top + t.height / 2 }; });
    await p.mouse.move(d.x - 60, d.y); await p.mouse.down(); await p.mouse.move(d.x + 4, d.y, { steps: 5 });
    const tip = await p.evaluate(() => { const t = document.getElementById('trackTip'); return !t.hidden && t.textContent; });
    ok(/^D · 33마디/.test(tip || ''), '끄는 동안(4px 옆) D에 붙음 (' + tip + ')');
    await p.mouse.up(); await p.waitForTimeout(600); let b2 = await bar(); ok(b2 === 33 || b2 === 34, '놓으면 33마디부터 (' + b2 + ')');
    // 눈금에서 먼 곳은 붙지 않음
    await p.mouse.move(d.x + 40, d.y); await p.mouse.down(); await p.mouse.move(d.x + 45, d.y, { steps: 3 });
    const tip2 = await p.evaluate(() => document.getElementById('trackTip').textContent); ok(/^\d+마디 · /.test(tip2), '먼 곳은 보통 위치 (' + tip2 + ')'); await p.mouse.up(); await p.waitForTimeout(400);
    // 다음 번호 전까지 구간으로
    await p.evaluate(() => { const s = document.getElementById('rehMode'); s.value = 'range'; s.dispatchEvent(new Event('change')); });
    await clickMark('B'); await p.waitForTimeout(800);
    const rg = await p.evaluate(() => [+document.getElementById('from').value, +document.getElementById('to').value]);
    ok(rg[0] === 11 && rg[1] === 24, 'B 구간 11~24 (' + rg + ')');
    I = await info(); ok(I.n === 1 && /^B/.test(I.labs[0]), '구간 안 번호만 눈금 (' + I.labs.join(' ') + ')');
    await p.evaluate(() => { const s = document.getElementById('rehMode'); s.value = 'play'; s.dispatchEvent(new Event('change')); });
    await p.click('#rangeAll'); await p.waitForTimeout(400); I = await info(); ok(I.n >= 10, '전 구간으로 돌리면 눈금 다시 ' + I.n);
  } else {
    ok(I.pe === 'none', '휴대폰: 눈금 글자는 보기만');
    ok(I.labs.length <= 2 && I.labs[0] === 'A 1', '휴대폰: 지금·다음 글자만 (' + I.labs.join(' | ') + ')');
    await p.click('#dockMore'); await p.waitForTimeout(500);
    const btns = await p.evaluate(() => [...document.querySelectorAll('#rehBtns button')].filter(b => b.getBoundingClientRect().width > 0).length);
    ok(btns >= 10, '휴대폰: 서랍 안 번호 단추 그대로 ' + btns);
    await p.evaluate(() => [...document.querySelectorAll('#rehBtns button')].find(b => /^D/.test(b.textContent)).click());
    await p.waitForFunction(() => window.__st.playing, null, { timeout: 150000 }); await p.waitForTimeout(700);
    I = await info(); ok(I.on === 'D 33' && I.labs.includes('E 43'), '재생 중 지금 D·다음 E (' + I.labs.join(' | ') + ')');
    const tl = await p.evaluate(() => { const t = document.getElementById('track').getBoundingClientRect(); return [...document.querySelectorAll('#rehMarks .rm:not(.nolab) button')].every(b => { const r = b.getBoundingClientRect(); return r.left >= t.left - 1 && r.right <= t.right + 1; }); });
    ok(tl, '휴대폰: 글자가 막대 밖으로 안 나감');
    // 손가락으로 끌어 E 눈금 근처(3px 옆)에 놓기
    const e = await p.evaluate(() => { const r = [...document.querySelectorAll('#rehMarks .rm')].find(r => r.firstChild.firstChild.textContent === 'E').getBoundingClientRect(), t = document.getElementById('track').getBoundingClientRect(); return { x: r.left, y: t.top + t.height / 2 }; });
    const cdp = await ctx.newCDPSession(p); const tp = async (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: e.y }] });
    await tp('touchStart', e.x - 30); for (const dx of [-20, -10, 0, 3]) { await tp('touchMove', e.x + dx); await p.waitForTimeout(40); }
    const tip = await p.evaluate(() => { const t = document.getElementById('trackTip'); return !t.hidden && t.textContent; });
    ok(/^E · 43마디/.test(tip || ''), '손가락 끌기 E 3px 옆 → E에 붙음 (' + tip + ')');
    await tp('touchEnd'); await p.waitForTimeout(700); const b3 = await bar(); ok(b3 === 43 || b3 === 44, '놓으면 43마디부터 (' + b3 + ')');
  }
  await p.screenshot({ path: '/tmp/pwrehmarks-' + (mode || 'desk') + '.png' });
  ok(!errs.length, '페이지 오류 없음 ' + errs.join(' | '));
  console.log(fail ? 'FAIL ' + fail : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0); })();
