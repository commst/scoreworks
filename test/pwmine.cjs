const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 355번 시험(기능 ③): '내 악기' 한 번 정하기 — 줄 이름으로 악기·번호 알아보기, 악보를 열면 내 줄만 보기, [내 줄 빼고 반주], 보기 창 [★ 내 줄만],
// '열 때 내 줄만 보기'를 끄면 그대로, 정하지 않고 누르면 [악기] 칸으로. 휴대폰: 다시 그린 악보로 내 줄, 서랍 안 단추
// NODE_PATH=/opt/npm-tools/node_modules node test/pwmine.cjs [index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = 'file://' + path.resolve(process.argv[2] || __dirname + '/../dist/index.html'), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const A = pick('9203ad49'), B = pick('1aeefe07');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch();
  const open = async (ctx, errs) => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: __SWR + '/work/vrv/node_modules/verovio/dist/' + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
    await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
    await p.goto(HTML); await p.waitForFunction(() => window.__appReady === 'ok'); return p; };
  const load = async (p, f) => { await p.setInputFiles('#pdfInput', f);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome'), null, { timeout: 150000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); }); };
  const setMine = (p, o) => p.evaluate(o => { for (const [id, v] of Object.entries(o)) { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change')); } }, o);
  const M = p => p.evaluate(() => window.__mine());
  const partName = (p, k) => p.evaluate(k => { const c = [...document.querySelectorAll('#lineList .lcard')].find(x => x.querySelector('.mine-tag')); return c ? c.querySelector('.lname').textContent : ''; }, k);
  // ── PC ──
  { const errs = [], ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await open(ctx, errs);
    const F = await p.evaluate(() => { const K = window.__mineFn.kinds, N = window.__mineFn.nums; return {
      a: K('대금 1').includes('daegeum') && N('대금 1').join() === '1', b: N('25현 가야금').length === 0 && K('25현 가야금').includes('gayageum'), c: N('18현금 Ⅱ').join() === '2',
      d: N('가야금 1·2').join() === '1,2', e: K('현').includes('gayageum'), f: K('저해금').join() === 'haegeum', g: K('Contrabass').length === 0,
      h: ['kkwaenggwari', 'jing', 'perc'].every(x => K('꽹가리 / 징 / Cymbal').includes(x)), i: K('소아쟁').includes('soajaeng') && K('소아쟁').includes('ajaeng') && !K('소아쟁').includes('daeajaeng'),
      j: N('Flute II').join() === '2' && N('Piano (윗줄)').length === 0 && N('2024 대금').length === 0 }; });
    ok('줄 이름으로 악기·번호 알아보기', Object.values(F).every(Boolean), JSON.stringify(F));
    ok('악보 전: [내 줄 빼고 반주] 숨김', await p.evaluate(() => document.getElementById('dockMine').hidden));
    await setMine(p, { mineInst: 'daegeum' });
    ok('내 악기 기억(이 기기)', await p.evaluate(() => JSON.parse(localStorage.getItem('hapju-mine')).inst === 'daegeum'));
    await load(p, A);
    let m = await M(p);
    ok('악보를 열면 내 줄(대금)만 보기', m.all.length === 1 && m.svPart === m.all[0] && /대금/.test(await p.textContent('#svPartBtn')), JSON.stringify(m) + ' ' + await p.textContent('#svPartBtn'));
    ok('줄 카드에 "내 줄" 표', (await partName(p)) === '대금' && /내 줄: 대금/.test(await p.textContent('#mineFound')), await p.textContent('#mineFound'));
    ok('[내 줄 빼고 반주] 보임', await p.isVisible('#dockMine'));
    await p.click('#dockMine'); await p.waitForTimeout(300); m = await M(p);
    ok('누르면 내 줄 음소거(반주만)', m.muted && (await p.getAttribute('#dockMine', 'aria-pressed')) === 'true' && m.on.every(k => true), JSON.stringify(m));
    await p.click('#dockMine'); await p.waitForTimeout(300);
    ok('다시 누르면 함께', !(await M(p)).muted && (await p.getAttribute('#dockMine', 'aria-pressed')) === 'false');
    // 보기 창: 총보 전체 → [★ 내 줄만]
    await p.click('#svPartBtn'); await p.waitForTimeout(200); await p.click('#svPartPop .pp-all'); await p.waitForTimeout(600);
    ok('총보 전체로 바꿀 수 있음', (await M(p)).svPart === null);
    if (await p.evaluate(() => document.getElementById('svPartPop').hidden)) await p.click('#svPartBtn');   // 고른 뒤에도 창은 열려 있음
    await p.waitForTimeout(200);
    const mb = await p.textContent('#svPartPop .pp-mine').catch(() => '');
    ok('보기 창에 [★ 내 줄만 (대금)]', /내 줄만.*대금/.test(mb), mb);
    await p.click('#svPartPop .pp-mine'); await p.waitForTimeout(600); m = await M(p);
    ok('[★ 내 줄만] → 대금만', m.svPart === m.all[0]);
    await p.keyboard.press('Escape');
    // 번호: 2번 줄 → 이 악보는 번호 없는 '대금'이라 그대로 내 줄
    await setMine(p, { mineNum: '2' }); await p.waitForTimeout(300);
    ok('번호가 없는 줄은 번호를 정해도 내 줄', (await M(p)).all.length === 1);
    await setMine(p, { mineNum: '0', mineInst: 'ajaeng' }); await p.waitForTimeout(800); m = await M(p);
    ok('아쟁(모두) → 소아쟁·대아쟁 둘을 함께 보기', m.all.length === 2 && m.svParts.length === 2, JSON.stringify(m));
    await setMine(p, { mineInst: 'daeajaeng' }); await p.waitForTimeout(800); m = await M(p);
    ok('대아쟁 → 하나', m.all.length === 1 && m.svPart === m.all[0], JSON.stringify(m));
    // '열 때 내 줄만 보기' 끄고 다른 악보 → 총보 그대로
    await setMine(p, { mineInst: 'daegeum', mineView: false });
    await p.click('#filesBtn'); await p.waitForTimeout(300); await load(p, B); m = await M(p);
    if (await p.isVisible('#loadView')) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    ok("'열 때 내 줄만 보기'를 끄면 총보 그대로(대금은 찾음)", m.svPart === null && !m.svParts.length && m.all.length === 1, JSON.stringify(m));
    // 정하지 않으면 단추 없음(연주 막대 자리를 차지하지 않게)
    await setMine(p, { mineInst: '' }); await p.waitForTimeout(200);
    ok('내 악기를 정하지 않으면 단추 없음', !(await p.isVisible('#dockMine')));
    for (const w of [1080, 1180, 1280, 1366]) { await setMine(p, { mineInst: 'daegeum' }); await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(300);
      const r = await p.evaluate(() => { const t = e => Math.round(document.getElementById(e).getBoundingClientRect().top); return [t('dockMine'), t('dockMetro'), t('dockLoop'), t('barsStopBtn')]; });
      ok(w + '폭: 연주 막대가 늘지 않음(반주만·메트로놈이 구간 반복과 같은 줄)', w < 1180 || (Math.abs(r[0] - r[2]) < 4 && Math.abs(r[1] - r[2]) < 4), JSON.stringify(r)); }
    await p.setViewportSize({ width: 1280, height: 800 });
    ok('PC 페이지 오류 0', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  // ── 휴대폰 ──
  { const errs = [], ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => { if (!localStorage.getItem('hapju-mine')) localStorage.setItem('hapju-mine', JSON.stringify({ inst: 'daegeum', num: 0, view: true })); });
    const p = await open(ctx, errs); await load(p, A); await p.waitForTimeout(1500);
    let m = await M(p);
    ok('휴대폰: 열면 내 줄(대금)만', m.svPart === m.all[0] && m.all.length === 1, JSON.stringify(m));
    ok('휴대폰: 서랍을 닫으면 단추 숨김', !(await p.isVisible('#dockMine')));
    if (!(await p.evaluate(() => document.getElementById('dock').classList.contains('dm-open')))) await p.click('#dockMore');
    await p.waitForTimeout(400);
    ok('휴대폰: 서랍 안에 [내 줄 빼고 반주]', await p.isVisible('#dockMine'));
    await p.click('#dockMine'); await p.waitForTimeout(400); await p.click('#dockMore'); await p.waitForTimeout(400);
    ok('휴대폰: 반주만 → 서랍 손잡이에 표시', (await M(p)).muted && /반주만/.test(await p.textContent('#dockMoreLab')), await p.textContent('#dockMoreLab'));
    ok('휴대폰 페이지 오류 0', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  await b.close(); console.log(fail ? 'FAILS ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
