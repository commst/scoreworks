const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 364번 시험(12-25 재점검 — 휴대폰 악보 크게): ① 휴대폰 세로 '악보만 보기' — 재생하면 위 막대·보기 단추·도구·마디 정보 줄·연주 막대 탭이 접히고
// 악보 칸이 화면 대부분, [▾ 도구]로 펴고, 멈추면 돌아옴, 끄는 설정 ② 휴대폰 도구 한 줄([확인 n]은 [보기 설정] 안), 위 손잡이 오른쪽(22px 빈 띠 없음)
// ③ 휴대폰 가로 — 위 막대·도구를 붙이지 않고, 재생하면 악보만 ④ PC(1280)는 그대로(재생해도 접지 않음)
// NODE_PATH=/opt/npm-tools/node_modules node test/pw364.cjs [index.html]
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = 'file://' + path.resolve(process.argv[2] || __dirname + '/../dist/index.html'), SM = __SWR + '/samples/', VRV = __SWR + '/work/vrv/node_modules/verovio/dist/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const A = pick(process.env.PRE || 'e8f58449');   // 남도아리랑
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
const dev = n => { const d = Object.assign({}, devices[n]); delete d.defaultBrowserType; return d; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = async o => {
    const ctx = await b.newContext(o), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
    await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
    await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
    await p.goto(HTML); await p.waitForFunction(() => window.__appReady === 'ok');
    await p.setInputFiles('#pdfInput', A);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome'), null, { timeout: 180000 }); await p.waitForTimeout(2000);
    await p.evaluate(() => { for (const r of window.__st.tempoRows) if (!(r.bpm > 0)) r.bpm = 80; const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
    return { ctx, p, errs };
  };
  const vis = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().height > 0; }, s);   // position: fixed는 offsetParent가 null
  const box = (p, s) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { y: Math.round(r.top), h: Math.round(r.height), b: Math.round(r.bottom) }; }, s);
  const play = async p => { await p.evaluate(() => document.getElementById('playBtn').click()); await p.waitForFunction(() => window.__st.playing, null, { timeout: 120000 }); await p.waitForTimeout(1500); };
  const pause = async p => { await p.evaluate(() => document.getElementById('playBtn').click()); await p.waitForTimeout(1200); };
  // ── 휴대폰 세로 ──
  { const { ctx, p, errs } = await page(dev('iPhone 13'));
    const tl = await p.evaluate(() => { const t = e => Math.round(document.getElementById(e).getBoundingClientRect().top); return { part: t('svPartBtn'), memo: t('svMemo'), more: t('svMore') }; });
    ok('휴대폰: 도구 한 줄([보기 설정]이 첫 단추와 같은 줄)', Math.abs(tl.more - tl.part) < 6 && Math.abs(tl.memo - tl.part) < 6, JSON.stringify(tl));
    ok('휴대폰: [확인 n]은 닫힌 보기 설정 안(안 보임)', !(await vis(p, '#svRevBox')));
    await p.click('#svMore'); await p.waitForTimeout(300);
    ok('휴대폰: [보기 설정]을 펴면 [확인 n]·\'재생하면 악보만 보기\'', (await vis(p, '#svRevBox')) && (await vis(p, '.sv-focus-opt')));
    await p.click('#svMore'); await p.waitForTimeout(300);
    const gap = await p.evaluate(() => Math.round(Math.min(...[...document.getElementById('vsBar').children].map(c => c.getBoundingClientRect()).filter(r => r.width).map(r => r.top)) - document.getElementById('topTgl').getBoundingClientRect().bottom));
    ok('휴대폰: 보기 단추 줄 위 빈 띠 없음(손잡이와 단추 사이 ' + gap + 'px)', gap >= 0 && gap <= 12);
    const vh = await p.evaluate(() => innerHeight), s0 = await box(p, '#svPanes');
    await play(p);
    const f = await p.evaluate(() => window.__focus()), s1 = await box(p, '#svPanes'), d1 = await box(p, '#dock');
    ok('휴대폰: 재생하면 악보만 보기', f.on && !(await vis(p, '.topbar')) && !(await vis(p, '.sv-tools')) && !(await vis(p, '#vsBar')) && !(await vis(p, '#svInfo')) && !(await vis(p, '.dock-tabs')), JSON.stringify(f));
    ok('휴대폰: 악보 칸이 화면의 70% 넘게, 화면 안에', s1.h > vh * 0.7 && s1.y >= 0 && s1.b <= d1.y + 1, JSON.stringify({ before: s0, after: s1, vh, dock: d1 }));
    ok('휴대폰: [▾ 도구] 보임', await vis(p, '#svFocusX'));
    await p.click('#svFocusX'); await p.waitForTimeout(600);
    ok('휴대폰: [▾ 도구]를 누르면 위쪽이 다시 보이고 재생은 계속', !(await p.evaluate(() => window.__focus().on)) && (await vis(p, '.topbar')) && (await vis(p, '.sv-tools')) && (await p.evaluate(() => window.__st.playing)));
    const s2 = await box(p, '#svPanes'), d2 = await box(p, '#dock');
    ok('휴대폰: 펴도 악보 칸 아래끝이 연주 막대 위', s2.b <= d2.y + 2, JSON.stringify({ s2, d2 }));
    await pause(p); await play(p);
    ok('휴대폰: 멈췄다 다시 재생하면 다시 악보만', await p.evaluate(() => window.__focus().on));
    await pause(p);
    ok('휴대폰: 멈추면 돌아옴', !(await p.evaluate(() => window.__focus().on)) && (await vis(p, '.topbar')));
    await p.click('#svMore'); await p.waitForTimeout(200); await p.click('.sv-focus-opt'); await p.click('#svMore'); await p.waitForTimeout(200);
    await play(p);
    ok('휴대폰: 설정을 끄면 재생해도 접지 않음', !(await p.evaluate(() => window.__focus().on)) && (await vis(p, '.sv-tools')) && (await p.evaluate(() => localStorage.getItem('hapju-focus') === '0')));
    const s3 = await box(p, '#svPanes'), d3 = await box(p, '#dock');
    ok('휴대폰: 끈 채 재생하면 악보 칸이 연주 막대 위까지 보이게 내림', s3.b <= d3.y + 2, JSON.stringify({ s3, d3 }));
    await pause(p);
    ok('휴대폰 페이지 오류 0', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  // ── 휴대폰 가로 ──
  { const { ctx, p, errs } = await page(dev('iPhone 13 landscape'));
    ok('가로: 위 막대·도구 줄을 붙이지 않음', await p.evaluate(() => getComputedStyle(document.getElementById('topbar')).position !== 'sticky' && getComputedStyle(document.querySelector('#scoreView .sv-tools')).position !== 'sticky'));
    const vh = await p.evaluate(() => innerHeight);
    await play(p);
    const s1 = await box(p, '#svPanes'), d1 = await box(p, '#dock');
    ok('가로: 재생하면 악보만, 악보 칸이 화면의 60% 넘게', (await p.evaluate(() => window.__focus().on)) && s1.h > vh * 0.6 && s1.y >= 0 && s1.b <= d1.y + 1, JSON.stringify({ s1, d1, vh }));
    ok('가로: 연주 막대 한 줄(탭 숨김)', d1.h < 70, JSON.stringify(d1));
    await pause(p);
    const s2 = await box(p, '#svPanes'), d2 = await box(p, '#dock');
    ok('가로: 멈추면 악보 칸이 연주 막대 위에 보이게', s2.b <= d2.y + 2 && s2.b > 40, JSON.stringify({ s2, d2 }));
    ok('가로 페이지 오류 0', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  // ── PC ──
  { const { ctx, p, errs } = await page({ viewport: { width: 1280, height: 800 } });
    ok('PC: [재생하면 악보만 보기] 설정은 안 보임', !(await vis(p, '.sv-focus-opt')));
    await play(p);
    ok('PC: 재생해도 접지 않음', !(await p.evaluate(() => window.__focus().on)) && (await vis(p, '.topbar')) && (await vis(p, '.sv-tools')));
    await pause(p);
    ok('PC 페이지 오류 0', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close(); }
  await b.close(); console.log(fail ? 'FAILS ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
