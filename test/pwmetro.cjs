const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 366번 시험: 연주 막대 [♩ 메트로놈 | ▾] — ▾로 치는 단위(몇 박으로 칠지)·크기를 바로 고름
//  ① PC: ▾ 누르면 작은 창, 단위를 고르면 [연주] 칸 '메트로놈 치는 단위'가 바뀌고 메트로놈이 켜짐, ▾ 앞에 '8분' 등, 연주 칸을 바꾸면 창도, 크기, Esc·밖 누르면 닫힘
//  ② 재생 중 [♩]로 끄기·창에서 단위 고르기 → 멈추지 않고 몇 초 뒤 새 소리(클릭 없음 → 클릭 있음)
//  ③ 1180~1440 폭에서 연주 막대 한 줄, ④ 휴대폰: 서랍을 열어야 보이고, 창이 화면 안·연주 막대 위
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwmetro.cjs [접두어(기본 e8f58449 남도아리랑)]   (HTML=… 으로 다른 판)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || 'e8f58449', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
const open = async (ctx, errs) => {
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr\.net\/npm\/pdfjs)/, r => r.abort());
  await p.goto(HTML); await p.waitForFunction(() => window.__appReady === 'ok', null, { timeout: 30000 });
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { for (const r of window.__st.tempoRows) if (!(r.bpm > 0)) r.bpm = 80; const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
};
const S = p => p.evaluate(() => { const $ = id => document.getElementById(id), pop = $('dockMetroPop'), pr = sel => { const x = pop.querySelector(sel + '[aria-pressed="true"]'); return x ? x.textContent : null; };
  return { on: $('optMetro').checked, div: $('optMetroDiv').value, vol: $('optMetroVol').value, pressed: $('dockMetro').getAttribute('aria-pressed'), u: $('dockMetroU').textContent, open: !pop.hidden, exp: $('dockMetroMore').getAttribute('aria-expanded'),
    nDiv: pop.querySelectorAll('[data-div]').length, nVol: pop.querySelectorAll('[data-vol]').length, pDiv: pr('[data-div]'), pVol: pr('[data-vol]'), onTxt: $('dmtOn').textContent, hint: $('dmtHint').textContent }; });
const clicks = p => p.evaluate(() => { const r = window.__st.rendered; if (!r) return -1; const t0 = r.plan.barTimes.length ? r.plan.barTimes[0].abs - 1e-6 : 0;   // 카운트인 클릭은 빼고 셈
  return r.plan.hits.filter(h => (h[1] === '클릭' || h[1] === '클릭강') && h[0] >= t0).length; });
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  // ── PC ──
  { const errs = [], ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await open(ctx, errs);
    await p.evaluate(() => { const c = document.getElementById('optMetro'); if (c.checked) { c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); } const d = document.getElementById('optMetroDiv'); d.value = 'beat'; d.dispatchEvent(new Event('change', { bubbles: true })); });
    let s = await S(p);
    ok('처음: ▾ 보임, 창 닫힘, ▾ 앞 글 없음(박마다)', await p.isVisible('#dockMetroMore') && !s.open && s.u === '' && s.exp === 'false', JSON.stringify(s));
    await p.click('#dockMetroMore'); await p.waitForTimeout(200); s = await S(p);
    ok('▾ 누르면 창: 단위 5개·크기 4개, 지금 값 표시, 꺼짐', s.open && s.exp === 'true' && s.nDiv === 5 && s.nVol === 4 && s.pDiv === '박마다' && s.pVol === '보통' && s.onTxt === '꺼짐', JSON.stringify(s));
    ok('창에 박 설명(빠르기 표의 기준 음표)', /기준 음표\(.*음표\)/.test(s.hint), s.hint);
    await p.click('#dmtDiv [data-div="e"]'); await p.waitForTimeout(200); s = await S(p);
    ok('8분음표마다 → 연주 칸 단위 e, 메트로놈 켜짐, ▾ 앞 \'8분\', 창은 열린 채', s.div === 'e' && s.on && s.pressed === 'true' && s.u === '8분' && s.open && s.pDiv === '8분음표마다' && s.onTxt === '켜짐', JSON.stringify(s));
    await p.evaluate(() => { const d = document.getElementById('optMetroDiv'); d.value = 's'; d.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(150); s = await S(p);
    ok('연주 칸에서 16분으로 바꾸면 창·단추도', s.pDiv === '16분음표마다' && s.u === '16분', JSON.stringify(s));
    await p.click('#dmtVol [data-vol="1.6"]'); await p.waitForTimeout(150); s = await S(p);
    ok('크기 \'크게\' → 연주 칸 크기 1.6', s.vol === '1.6' && s.pVol === '크게', JSON.stringify(s));
    await p.click('#dmtOn'); await p.waitForTimeout(150); s = await S(p);
    ok('창의 [켜짐] 누르면 꺼짐(단추도)', !s.on && s.pressed === 'false' && s.onTxt === '꺼짐', JSON.stringify(s));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150); s = await S(p);
    ok('Esc로 닫힘', !s.open && s.exp === 'false');
    await p.click('#dockMetroMore'); await p.waitForTimeout(150); await p.mouse.click(400, 300); await p.waitForTimeout(150); s = await S(p);
    ok('밖을 누르면 닫힘', !s.open);
    await p.click('#dockMetro'); await p.waitForTimeout(150); s = await S(p);
    ok('[♩] 누르면 켜짐(단위는 그대로)', s.on && s.div === 's' && s.pressed === 'true', JSON.stringify(s));
    // ② 재생 중 바꾸기
    await p.evaluate(() => document.getElementById('playBtn').click());
    await p.waitForFunction(() => window.__st.playing && !/카운트|만드는/.test(document.getElementById('nowText').textContent) && window.__live().now >= 2, null, { timeout: 120000 });
    await p.waitForTimeout(600);
    const c0 = await clicks(p), a = await p.evaluate(() => window.__live());
    ok('재생: 16분 메트로놈 클릭 있음', c0 > 0, String(c0));
    await p.click('#dockMetro'); await p.waitForTimeout(300);
    let L = await p.evaluate(() => window.__live()), txt = await p.evaluate(() => document.getElementById('nowText').textContent);
    ok('재생 중 [♩]로 끄기 → 멈추지 않음, \'바꾸는 중…\'', L.playing && L.t > a.t && /바꾸는 중/.test(txt), JSON.stringify({ t0: a.t, t1: L.t, txt }));
    await p.waitForFunction(u => window.__live().url !== u && !window.__live().wait, a.url, { timeout: 90000 }).catch(() => {});
    L = await p.evaluate(() => window.__live()); const c1 = await clicks(p);
    ok('새 소리로 바뀜 — 클릭 없음, 계속 재생', L.url !== a.url && L.playing && c1 === 0, JSON.stringify({ c1, playing: L.playing }));
    await p.click('#dockMetroMore'); await p.waitForTimeout(150); await p.click('#dmtDiv [data-div="beat"]'); await p.waitForTimeout(300);
    const u1 = L.url; L = await p.evaluate(() => window.__live());
    ok('재생 중 창에서 박마다 → 켜지고 멈추지 않음', L.playing && (await S(p)).on, JSON.stringify({ playing: L.playing }));
    await p.waitForFunction(u => window.__live().url !== u && !window.__live().wait, u1, { timeout: 90000 }).catch(() => {});
    L = await p.evaluate(() => window.__live()); const c2 = await clicks(p);
    ok('새 소리 — 박마다 클릭(16분보다 적음), 계속 재생', L.url !== u1 && L.playing && c2 > 0 && c2 < c0, JSON.stringify({ c0, c2 }));
    await p.evaluate(() => document.getElementById('playBtn').click()); await p.waitForTimeout(300);
    // ③ 폭마다 한 줄
    for (const w of [1180, 1280, 1366, 1440]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(250);
      const r = await p.evaluate(() => { const t = e => Math.round(document.getElementById(e).getBoundingClientRect().top); return [t('dockMetroMore'), t('dockMetro'), t('dockLoop'), t('playBtn') - 8]; });
      ok(w + '폭: ▾·메트로놈이 구간 반복과 같은 줄', Math.abs(r[0] - r[2]) < 4 && Math.abs(r[1] - r[2]) < 4, JSON.stringify(r)); }
    ok('PC 페이지 오류 0', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  // ── 휴대폰 ──
  { const errs = [], ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await open(ctx, errs);
    await p.evaluate(() => { const d = document.getElementById('dock'); if (d.classList.contains('dm-open')) document.getElementById('dockMore').click(); }); await p.waitForTimeout(300);
    ok('휴대폰: 서랍을 닫으면 메트로놈 단추 숨김', !(await p.isVisible('#dockMetroMore')));
    await p.click('#dockMore'); await p.waitForTimeout(400);
    ok('서랍을 열면 [♩ 메트로놈 ▾] 보임', await p.isVisible('#dockMetro') && await p.isVisible('#dockMetroMore'));
    await p.tap('#dockMetroMore'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const a = document.getElementById('dockMetroPop').getBoundingClientRect(), d = document.getElementById('dock').getBoundingClientRect(); return { l: Math.round(a.left), r: Math.round(a.right), b: Math.round(a.bottom), t: Math.round(a.top), dock: Math.round(d.top) }; });
    ok('창이 화면 안, 연주 막대 위', r.l >= 0 && r.r <= 390 && r.b <= r.dock + 1 && r.t >= 0, JSON.stringify(r));
    await p.tap('#dmtDiv [data-div="beat2"]'); await p.waitForTimeout(200); const s = await S(p);
    ok('휴대폰: 박 + 반박 → 켜짐, ▾ 앞 \'박+반\'', s.on && s.div === 'beat2' && s.u === '박+반', JSON.stringify(s));
    ok('휴대폰 페이지 오류 0', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  await b.close(); console.log(fail ? `FAIL ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
