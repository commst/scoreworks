const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 449번: 연주모드를 무작위로 눌러 오류(pageerror·console error)와 이상 상태를 찾는다
// node test/fuzzpf.cjs [씨앗=1] [횟수=80] [샘플 접두어=9203ad49] [phone|tablet|wide] — HTML=다른 판, SHOW=1이면 누른 것을 모두 적음
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [seed0 = '1', N0 = '80', pre = '9203ad49', dev = 'tablet'] = process.argv.slice(2), SM = __SWR + '/samples/', N = +N0;
let s = +seed0 * 7919 + 13; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }, ri = n => Math.floor(rnd() * n), pickOf = a => a[ri(a.length)];
const VP = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, wide: { width: 1180, height: 820 } };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: VP[dev], hasTouch: true, permissions: ['microphone', 'camera'], acceptDownloads: true }), p = await ctx.newPage(), errs = [], log = [];
  const add = m => { const t = m + ' @ ' + log.slice(-4).join(' > '); if (!errs.some(e => e.split(' @ ')[0] === m)) { errs.push(t); console.log('!! ' + t); } };
  p.on('pageerror', e => add('PAGEERR ' + e.message + ' | ' + (e.stack || '').split('\n').slice(1, 4).map(x => x.trim().replace(/file:.*index\.html:/, 'L')).join(' ; ')));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource|lame/.test(m.text())) add('CONSOLE ' + m.text().slice(0, 200)); });
  p.on('dialog', d => rnd() < 0.7 ? d.accept() : d.dismiss());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr\.net\/npm\/pdfjs).*/, r => r.abort());
  await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); });
  await p.goto('file://' + path.resolve(process.env.HTML || 'dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  const t = `/tmp/pick-${pre}-fz-${process.pid}.pdf`; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 }); await p.waitForTimeout(500);
  const on = () => p.evaluate(() => window.__pf.PF.on);
  const enter = async () => { await p.evaluate(() => window.__pf.enter()); await p.waitForTimeout(500); };
  const step = async (name, fn) => { log.push(name); if (process.env.SHOW) console.log(name); try { await fn(); } catch (e) { if (!/Timeout|not visible|detached|intercepts|outside of the viewport|not enabled|disabled|not attached/i.test(e.message)) add('ACT ' + name + ': ' + e.message.split('\n')[0]); } };
  // #pf 안의 보이는 단추·칸 가운데 하나를 실제로 누름(가려진 것은 건너뜀)
  const ctl = async sel => {
    const c = await p.evaluate(([sel, r]) => { const L = [...document.querySelectorAll(sel)].filter(e => { if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || e.disabled) return false; const b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; if (b.width < 2 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false; const h = document.elementFromPoint(x, y); return h && (e === h || e.contains(h) || h.contains(e)); });
      if (!L.length) return null; const e = L[Math.floor(r * L.length)], b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, tag: e.tagName, id: e.id || e.className || '', txt: (e.textContent || '').trim().slice(0, 14), type: e.type || '', opts: e.tagName === 'SELECT' ? [...e.options].map(o => o.value) : null }; }, [sel, rnd()]);
    return c; };
  await enter(); let mw = 0;
  const T0 = Date.now(), LIM = +(process.env.LIMIT || 75) * 1000; let i = 0;
  for (; i < N && Date.now() - T0 < LIM; i++) {
    if (!(await on())) { await step('들어가기', enter); }
    const r = rnd();
    if (r < 0.55) { const c = await ctl('#pf button, #pf select, #pf input'); if (c) await step(`${c.tag}#${c.id}[${c.txt}]`, async () => {
      if (c.opts) await p.evaluate(([id, v]) => { const e = document.getElementById(id); if (!e) return; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [c.id, pickOf(c.opts)]);
      else if (c.type === 'range') await p.mouse.click(c.x + (rnd() - 0.5) * 60, c.y); else await p.mouse.click(c.x, c.y); }); }
    else if (r < 0.68) { const v = p.viewportSize(), x = v.width * rnd(), y = v.height * (0.08 + rnd() * 0.8); await step(`누르기(${x | 0},${y | 0})`, () => rnd() < 0.5 ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)); }
    else if (r < 0.80) { const k = pickOf(['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp', 'Space', 'Escape', 'Enter', 'Home']); await step('자판 ' + k, () => p.keyboard.press(k)); }
    else if (r < 0.86) { const v = p.viewportSize(); await step('화면 돌리기', () => p.setViewportSize({ width: v.height, height: v.width })); }
    else if (r < 0.90) { const v = p.viewportSize(), x = v.width / 2, y = v.height / 2, d = (rnd() < 0.5 ? 1 : -1) * v.width * 0.35; await step('끌기', async () => { await p.mouse.move(x - d, y); await p.mouse.down(); for (let q = 1; q <= 5; q++) await p.mouse.move(x - d + 2 * d * q / 5, y + ri(8)); await p.mouse.up(); }); }
    else if (r < 0.94) await step('나갔다 들어오기', async () => { await p.evaluate(() => window.__pf.exit()); await p.waitForTimeout(ri(300)); await enter(); });
    else if (r < 0.97) await step('두 번 연달아 켜고 끄기', async () => { await p.evaluate(() => { window.__pf.exit(); window.__pf.enter(); window.__pf.exit(); }); await p.waitForTimeout(400); });
    else await step('기다리기', () => p.waitForTimeout(1500));
    await p.waitForTimeout(60 + ri(350));
    const st = await p.evaluate(() => { const P = window.__pf.PF, o = [], pf = document.getElementById('pf'), vis = pf.checkVisibility();
      if (P.on) { if (!vis) o.push('켜져 있는데 화면이 안 보임'); const ord = window.__pf.order(); if (P.pos && !(P.pos.i >= 0 && P.pos.i < ord.length)) o.push(`자리가 순서 밖(${P.pos.i}/${ord.length})`); if (P.pos && !(P.pos.f >= 0 && P.pos.f <= 1.001)) o.push('마디 안 비율 이상 ' + P.pos.f);
        if (!document.querySelector('#pfStage canvas, #pfStage .pf-pg, #pfStage .pf-slot, #pfStage > *')) o.push('쪽이 하나도 없음'); if (/NaN|undefined|null/.test(pf.innerText)) o.push('글자에 NaN·undefined: ' + (pf.innerText.match(/.{0,12}(NaN|undefined|null).{0,12}/) || [''])[0]);
        if (pf.scrollWidth > innerWidth + 8) o.push(`옆으로 넘침 ${pf.scrollWidth}/${innerWidth}`); }
      else { if (vis) o.push('꺼졌는데 화면이 보임'); if (P.mic) o.push('꺼졌는데 마이크가 켜져 있음'); }
      return o; }).catch(e => [e.message]);
    for (const m of st) add('상태 ' + m);
  }
  await p.evaluate(() => { if (window.__pf.PF.on) window.__pf.exit(true); }); await p.waitForTimeout(800);
  const end = await p.evaluate(() => ({ on: window.__pf.PF.on, mic: !!window.__pf.PF.mic, vis: document.getElementById('pf').checkVisibility(), bars: window.__pa.state.bars.length, dis: document.getElementById('playBtn').disabled })); if (end.on || end.mic || end.vis || !end.bars) add('끝 상태 ' + JSON.stringify(end));
  await b.close(); fs.unlinkSync(t); console.log(`씨앗 ${seed0} ${pre} ${dev}: ${i}번 · ${errs.length ? '문제 ' + errs.length : '이상 없음'}`); process.exit(errs.length ? 1 : 0);
})().catch(e => { console.log('시험 자체 오류', e.message.split('\n')[0]); process.exit(2); });
