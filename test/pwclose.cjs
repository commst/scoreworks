const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 433번 시험: 위 막대 [악보 닫기] — 첫 화면으로, 방금 고친 설정은 저장, '최근 연 악보'에서 다시 열면 그대로, 새로 고쳐도 첫 화면, 읽는 중에는 흐리게,
// 재생·편집·메모·인쇄 모양 중에 닫기, 자동 저장이 꺼져 있으면 물음, 화면 폭마다 위 막대가 겹치지 않음. 보관함 곡은 pwlib 6-1
// NODE_PATH=/opt/npm-tools/node_modules node test/pwclose.cjs
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const SM = process.env.SAMPLES || __SWR + '/samples/'; const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const A = pick('1aeefe07'), C = pick('0864d10f');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), errs = [], dlg = []; let answer = true;
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { dlg.push(d.message()); return answer ? d.accept() : d.dismiss(); });
  await p.addInitScript(() => localStorage.setItem('hapju-tips-edit', '1'));
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/**', r => { const f = __SWR + '/work/vrv/node_modules/verovio/' + r.request().url().split(/verovio@[^/]+\//)[1]; fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'text/javascript' }) : r.abort(); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  const boot = async () => { await p.waitForFunction(() => window.__appReady === 'ok'); await p.waitForTimeout(700); };
  const ready = async () => { await p.waitForFunction(() => window.__pa.state.score && !document.getElementById('closeBtn').disabled && !document.body.classList.contains('welcome'), null, { timeout: 90000 }); await p.waitForTimeout(700); };
  const st = () => p.evaluate(() => ({ welcome: document.body.classList.contains('welcome'), score: !!window.__pa.state.score, btn: document.getElementById('closeBtn').checkVisibility(), hero: document.querySelector('.load-view .hero').checkVisibility(), dock: document.querySelector('.dock').checkVisibility(), rec: [...document.querySelectorAll('#recentList .rc-t')].filter(e => e.checkVisibility()).map(e => e.textContent), msg: document.getElementById('msg').textContent }));
  const reopen = async () => { await p.click('#recentList .rc-open'); await ready(); };
  await p.goto('file://' + path.resolve('dist/index.html')); await boot();
  ok(!(await st()).btn, '첫 화면에는 [악보 닫기] 없음');
  await p.setInputFiles('#pdfInput', A);
  await p.waitForFunction(() => !document.body.classList.contains('welcome'));
  ok(await p.isDisabled('#closeBtn'), '읽는 중에는 흐리게(누를 수 없음)');
  await ready();
  const pos = await p.evaluate(() => { const f = document.getElementById('filesBtn'), c = document.getElementById('closeBtn'); return f.nextElementSibling === c && c.checkVisibility() && c.innerText.trim(); });
  ok(pos === '악보 닫기', '[악보 파일] 바로 옆 [악보 닫기]');
  // 고치자마자(0.7초 자동 저장 전) 닫기
  const song = await p.textContent('#tbSongName');
  await p.click('#filesBtn'); await p.fill('#songTitleIn', '닫기 시험곡'); await p.press('#songTitleIn', 'Enter'); await p.click('#filesClose');
  await p.click('#closeBtn'); await p.waitForTimeout(500); let s = await st();
  ok(s.welcome && !s.score && !s.btn && s.hero && !s.dock && /닫았습니다/.test(s.msg), '닫기 → 첫 화면 ' + JSON.stringify(s));
  ok(s.rec.length === 1, "'최근 연 악보'에 남음 " + JSON.stringify(s.rec) + ' ← ' + song);
  await p.screenshot({ path: '/tmp/pwclose-home.png' });
  await p.reload(); await boot(); s = await st();
  ok(s.welcome && !s.score && s.rec.length === 1, '새로 고쳐도 첫 화면(저절로 다시 열지 않음)');
  await reopen();
  ok((await p.textContent('#tbSongName')).trim() === '닫기 시험곡', '다시 열면 닫기 직전에 고친 것이 그대로 ' + await p.textContent('#tbSongName'));
  // 재생 중
  await p.click('#playBtn'); await p.waitForTimeout(1500); await p.click('#closeBtn'); await p.waitForTimeout(1500); s = await st();
  ok(s.welcome && await p.evaluate(() => document.getElementById('playBtn').getAttribute('aria-label') === '재생'), '재생 중에 닫으면 멈추고 첫 화면');
  // 편집·메모 쓰기·인쇄 모양 중
  await reopen(); await p.click('#svEdit'); await p.waitForTimeout(1200); await p.click('#closeBtn'); await p.waitForTimeout(400); s = await st();
  ok(s.welcome, '편집 중에 닫기'); await p.screenshot({ path: '/tmp/pwclose-edit.png' });
  await reopen(); ok(await p.evaluate(() => document.getElementById('svPractice').getAttribute('aria-pressed') === 'true'), '다시 열면 [재생] 모드');
  await p.click('#svMemo'); await p.waitForTimeout(200); await p.evaluate(() => { const x = [...document.querySelectorAll('#memoPop button')].find(e => /메모 쓰기/.test(e.textContent)); x.click(); }); await p.waitForTimeout(400);
  await p.click('#closeBtn'); await p.waitForTimeout(400); s = await st();
  ok(s.welcome, '메모 쓰는 중에 닫기'); await p.screenshot({ path: '/tmp/pwclose-memo.png' });
  await reopen(); ok(await p.evaluate(() => !document.body.classList.contains('memo-mode') && document.getElementById('memoModeBar').hidden), '다시 열면 메모 쓰기는 꺼져 있음'); await p.screenshot({ path: '/tmp/pwclose-memo2.png' }); await p.click('#closeBtn'); await p.waitForTimeout(400);
  // 다른 악보를 이어서 열기
  await p.setInputFiles('#partsInput', C); await ready();
  ok((await p.evaluate(() => window.__pa.state.parts.length)) === 1, '닫은 뒤 파트보 열기');
  // 자동 저장이 꺼져 있으면 물음
  await p.evaluate(() => { const c = document.getElementById('setAutoSave'); c.checked = false; c.dispatchEvent(new Event('change')); });
  answer = false; await p.click('#closeBtn'); await p.waitForTimeout(300); s = await st(); ok(!s.welcome && s.score && dlg.some(t => /자동 저장이 꺼져/.test(t)), '자동 저장 꺼짐: 물음 → 취소하면 그대로');
  answer = true; await p.click('#closeBtn'); await p.waitForTimeout(500); s = await st(); ok(s.welcome && s.rec.length === 2, '확인하면 닫힘 ' + JSON.stringify(s.rec));
  // 화면 폭마다 위 막대가 겹치거나 넘치지 않음
  await reopen(); const badW = [];
  for (const w of [320, 360, 390, 430, 560, 600, 768, 820, 900, 901, 960, 1024, 1100, 1180, 1280, 1440]) {
    await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(80);
    const r = await p.evaluate(() => { const L = [...document.querySelectorAll('.tb-left > *, .tb-logo, .tb-right > *')].filter(e => e.checkVisibility() && e.offsetWidth > 1).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }).sort((a, b) => a[0] - b[0]); return L.some((x, i) => i && x[0] < L[i - 1][1] - 0.5) || L[L.length - 1][1] > innerWidth || document.documentElement.scrollWidth > innerWidth || !document.getElementById('closeBtn').checkVisibility(); });
    if (r) badW.push(w); if (w === 390) await p.screenshot({ path: '/tmp/pwclose-390.png' }); if (w === 1280) await p.screenshot({ path: '/tmp/pwclose-1280.png' });
  }
  ok(!badW.length, '폭 320~1440: 위 막대 겹침·넘침 없음 ' + badW.join());
  await p.setViewportSize({ width: 390, height: 844 }); await p.click('#closeBtn'); await p.waitForTimeout(500); ok((await st()).welcome, '휴대폰 폭에서 닫기'); await p.screenshot({ path: '/tmp/pwclose-home390.png' });
  ok(!errs.length, '페이지 오류 0 ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? 'FAILS ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
