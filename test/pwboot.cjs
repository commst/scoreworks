const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 시작 시험: 저장된 설정(localStorage)이 여러 가지인 상태로 앱을 열어 끝까지 시작되는지(__appReady) 본다.
// node test/pwboot.cjs <index.html 절대경로>   (113번: '악보로 보기'를 저장해 두면 시작이 멈추던 문제)
const { chromium } = require('playwright');
const html = require('path').resolve(process.argv[2] || 'dist/index.html');
const states = {
  empty: {},
  scoreView: { 'hapju-view': JSON.stringify({ mode: 'score', zoom: 1.5, follow: true }) },
  scoreViewNoFollow: { 'hapju-view': JSON.stringify({ mode: 'score', zoom: 1, follow: false }) },
  tabSave: { 'hapju.tab': 'save' },
  tabPlayScore: { 'hapju.tab': 'play', 'hapju-view': JSON.stringify({ mode: 'score' }) },
  prefsOff: { 'hapju-prefs': JSON.stringify({ autoSave: false, autoLoad: false }) },
  tone: { 'hapju.tab': 'tone', 'hapju-tone': JSON.stringify({ master: { lo: 3, hi: -2 }, inst: { gayageum: { vol: 150, mid: 4 }, daegeum: { lo: -6 } }, perc: { '장구': { vol: 60, hi: 6 }, '북': { lo: 5 } } }) },
  toneBroken: { 'hapju-tone': '{"inst":7,"perc":"x","master":[1]', 'hapju.tab': 'tone' },
  toneOdd: { 'hapju-tone': JSON.stringify({ master: 'a', inst: { nope: { vol: 'x', lo: 99 }, gayageum: null }, perc: { '없음': { vol: -5 } } }) },
  recView: { 'hapju-view': JSON.stringify({ mode: 'score', src: 'rec', zoom: 1.25 }) },   // 213번: 인식 악보(Verovio를 못 받아도 시작은 됨)
  sideView: { 'hapju-view': JSON.stringify({ mode: 'score', src: 'side', zoom: 2 }) },
  srcOdd: { 'hapju-view': JSON.stringify({ mode: 'map', src: 'zzz' }) },
  broken: { 'hapju-view': '{bad json', 'hapju.tab': 'nope', 'hapju-prefs': '[' },
};
// 탭 × 보기 조합 전부
for (const tab of ['inst', 'tempo', 'play', 'save', 'tone']) for (const mode of ['map', 'score']) states[`${tab}-${mode}`] = { 'hapju.tab': tab, 'hapju-view': JSON.stringify({ mode, zoom: 2, follow: mode === 'map' }) };
const VPS = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844, isMobile: true, hasTouch: true }, tabletLand: { width: 1180, height: 820, isMobile: true, hasTouch: true } };
(async () => {
  const b = await chromium.launch(); let bad = 0;
  for (const [vpn, vp] of Object.entries(VPS)) for (const [name0, ls] of Object.entries(states)) {
    const name = vpn + ' ' + name0;
    const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
    await p.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, ls);
    await p.goto('file://' + html);
    let ok = false; try { await p.waitForFunction(() => window.__appReady === 'ok', null, { timeout: 15000 }); ok = true; } catch (e) {}
    const shown = await p.evaluate(() => { const m = document.getElementById('bootMsg'); return m && !m.hidden ? document.getElementById('bootText').textContent.slice(0, 120) : ''; });
    if (!ok || shown || errs.length) bad++;
    console.log((ok && !shown && !errs.length ? 'ok  ' : 'FAIL') + ' ' + name + (errs.length ? ' · ' + errs.join(' | ').slice(0, 200) : '') + (shown ? ' · 안내: ' + shown : ''));
    // 예시 장단 재생 한 번(시작 직후 단추가 동작하는지)
    if (ok) { try { await p.evaluate(() => document.getElementById('playBtn') && document.getElementById('playBtn').click()); await p.waitForTimeout(400); } catch (e) {} if (errs.length) { bad++; console.log('FAIL ' + name + ' 재생 후 오류 · ' + errs.join(' | ').slice(0, 200)); } }
    await ctx.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
