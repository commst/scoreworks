const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 색상 테마 시험(사용자 12-28 '색상 테마 다섯 가지쯤, 취향대로'): 위 막대 [🎨] → 자동·한지·청자·홍매·먹·남색 밤
// ① 처음 = 자동(속성 없음) ② 판 열기·여섯 칸·자동 고름 ③ 청자 고르면 속성·색·저장·위 띠 색 ④ 새로 고쳐도 그대로(그리기 전 붙임)
// ⑤ 기기가 어두운 모드여도 밝은 테마는 밝게 ⑥ 먹 = 어두운 색 ⑦ 자동 + 어두운 기기 = 먹, 저장 지움 ⑧ Esc·바깥 누르기로 닫기, 화살표로 고르기
// ⑨ 휴대폰: 위 막대 안에 들어감·판이 화면 안 ⑩ 악보를 연 뒤에도 바뀜(연주 막대 색) ⑪ 어두운 화면: [음표만·율명·구음] 안 고른 칸 바탕 없음
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwtheme.cjs [접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
const st = p => p.evaluate(() => { const r = document.documentElement, cs = getComputedStyle(r); return { th: r.getAttribute('data-theme'), pal: r.getAttribute('data-pal'), bg: cs.getPropertyValue('--c-hanji').trim(), pr: cs.getPropertyValue('--c-primary').trim(), dock: cs.getPropertyValue('--c-dock').trim(), ls: localStorage.getItem('hapju-theme'), meta: document.querySelector('meta[name="theme-color"]').getAttribute('content') }; });
async function newPage(b, o = {}) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1440, height: 900 } }, o)); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForFunction(() => window.__appReady === 'ok' && window.__theme, null, { timeout: 30000 }); await p.waitForTimeout(300);
  return p;
}
(async () => {
  const b = await chromium.launch();
  let p = await newPage(b);
  // ①
  let s = await st(p);
  ok('① 처음 = 자동(data-theme·data-pal 없음, 저장 없음, 한지 색)', !s.th && !s.pal && !s.ls && s.bg === '#F3F1EC', JSON.stringify(s));
  ok('  위 막대 [🎨] 단추 보임', await p.evaluate(() => { const e = document.getElementById('themeBtn'); return !!(e && e.offsetParent && e.closest('#topbar') && e.querySelector('use[href="#i-palette"]')); }));
  // ②
  await p.click('#themeBtn'); await p.waitForTimeout(200);
  const pop = await p.evaluate(() => { const e = document.getElementById('themePop'); return { vis: !e.hidden && e.getBoundingClientRect().height > 100, n: e.querySelectorAll('.th-opt').length, names: [...e.querySelectorAll('.th-name')].map(x => x.textContent.trim()), on: [...e.querySelectorAll('.th-opt[aria-checked="true"]')].map(x => x.dataset.k), ex: document.getElementById('themeBtn').getAttribute('aria-expanded') }; });
  ok('② 판 열림 · 여섯 칸(자동·한지·청자·홍매·먹·남색 밤) · 자동 고름', pop.vis && pop.n === 6 && pop.names.join() === '자동,한지,청자,홍매,먹,남색 밤' && pop.on.join() === 'auto' && pop.ex === 'true', JSON.stringify(pop));
  // ③
  await p.click('#themePop .th-opt[data-k="cheongja"]'); await p.waitForTimeout(200);
  s = await st(p);
  ok('③ 청자: data-theme=light·data-pal=cheongja, 바탕·주 색·연주 막대 색, 저장, 위 띠 색', s.th === 'light' && s.pal === 'cheongja' && s.bg === '#ECF1EE' && s.pr === '#2A7468' && s.dock === '#182622' && s.ls === 'cheongja' && s.meta === '#F6F9F7', JSON.stringify(s));
  ok('  판은 열린 채 청자에 ✓', await p.evaluate(() => !document.getElementById('themePop').hidden && document.querySelector('#themePop .th-opt[aria-checked="true"]').dataset.k === 'cheongja'));
  const btnBg = await p.evaluate(() => getComputedStyle(document.getElementById('filesBtn')).backgroundColor);
  ok('  단추 바탕도 테마 색(악보 파일 = 옅은 청록)', btnBg === 'rgb(223, 238, 233)', btnBg);
  // ④
  await p.reload(); await p.waitForFunction(() => window.__appReady === 'ok', null, { timeout: 30000 });
  s = await st(p);
  const early = await p.evaluate(() => performance.getEntriesByType('navigation').length > 0 && document.documentElement.getAttribute('data-pal'));
  ok('④ 새로 고쳐도 청자(머리 스크립트가 붙임)', s.pal === 'cheongja' && s.bg === '#ECF1EE' && early === 'cheongja', JSON.stringify(s));
  const headOk = await p.evaluate(() => [...document.head.querySelectorAll('script')].some(x => /hapju-theme/.test(x.textContent)));
  ok('  테마 붙이는 스크립트가 머리에 있음', headOk);
  // ⑧ 닫기·화살표
  await p.click('#themeBtn'); await p.waitForTimeout(150);
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150);
  s = await st(p);
  ok('⑧ 화살표 →: 다음 테마(홍매)로', s.pal === 'hongmae' && await p.evaluate(() => document.activeElement && document.activeElement.dataset.k === 'hongmae'), JSON.stringify(s));
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  ok('  Esc로 닫힘 · 단추에 초점', await p.evaluate(() => document.getElementById('themePop').hidden && document.activeElement.id === 'themeBtn' && document.getElementById('themeBtn').getAttribute('aria-expanded') === 'false'));
  await p.click('#themeBtn'); await p.waitForTimeout(150); await p.mouse.click(700, 500); await p.waitForTimeout(150);
  ok('  바깥을 누르면 닫힘', await p.evaluate(() => document.getElementById('themePop').hidden));
  // ⑥
  await p.click('#themeBtn'); await p.click('#themePop .th-opt[data-k="meok"]'); await p.waitForTimeout(200);
  s = await st(p);
  ok('⑥ 먹: data-theme=dark, data-pal 없음, 어두운 바탕', s.th === 'dark' && !s.pal && s.bg === '#111319' && s.ls === 'meok', JSON.stringify(s));
  // 남색 밤·한지
  await p.click('#themePop .th-opt[data-k="nam"]'); await p.waitForTimeout(150); s = await st(p);
  ok('  남색 밤: data-theme=dark + data-pal=nam, 남색 바탕·옥색, 저장', s.th === 'dark' && s.pal === 'nam' && s.bg === '#0D1830' && s.pr === '#6FD6C3' && s.dock === '#08101F' && s.ls === 'nam', JSON.stringify(s));
  const memoDark = await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  ok('  남색 밤도 어두운 화면(color-scheme dark — 어두운 규칙 따라옴)', /dark/.test(memoDark), memoDark);
  await p.click('#themePop .th-opt[data-k="hanji"]'); await p.waitForTimeout(150); s = await st(p);
  ok('  한지: data-theme=light, data-pal 없음, 한지 색(기기가 어두워도 밝게)', s.th === 'light' && !s.pal && s.bg === '#F3F1EC' && s.ls === 'hanji', JSON.stringify(s));
  ok('  오류 없음', p.errs.length === 0, p.errs.join(' | '));
  await p.context().close();
  // ⑤ ⑦ 기기가 어두운 모드
  p = await newPage(b, { colorScheme: 'dark' });
  s = await st(p);
  ok('⑦ 자동 + 어두운 기기 = 먹 색', !s.th && s.bg === '#111319', JSON.stringify(s));
  await p.evaluate(() => window.__theme.set('hongmae')); await p.waitForTimeout(150); s = await st(p);
  ok('⑤ 어두운 기기에서도 홍매는 밝게', s.th === 'light' && s.pal === 'hongmae' && s.bg === '#F7F0EF' && s.pr === '#A33A5C', JSON.stringify(s));
  await p.evaluate(() => window.__theme.set('auto')); await p.waitForTimeout(150); s = await st(p);
  ok('  자동으로 되돌리면 저장 지움 · 다시 먹 색', !s.ls && !s.th && !s.pal && s.bg === '#111319', JSON.stringify(s));
  ok('  오류 없음', p.errs.length === 0, p.errs.join(' | '));
  await p.context().close();
  // ⑩ ⑪ 악보를 연 뒤
  p = await newPage(b);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.click('#viewScore'); await p.waitForTimeout(800);
  await p.evaluate(() => window.__theme.set('hongmae')); await p.waitForTimeout(200);
  const dk = await p.evaluate(() => getComputedStyle(document.getElementById('dock')).backgroundColor);
  ok('⑩ 악보를 연 뒤 홍매: 연주 막대 = 연지 먹색', dk === 'rgb(42, 28, 34)', dk);
  await p.evaluate(() => window.__theme.set('nam')); await p.waitForTimeout(200);
  const lab = await p.evaluate(() => [...document.querySelectorAll('#svLabLbl .btn')].map(e => [e.getAttribute('aria-pressed'), getComputedStyle(e).backgroundColor]));
  ok('⑪ 남색 밤(어두운 화면): [음표만·율명·구음] 안 고른 칸은 바탕 없음, 고른 칸만 면', lab.length === 3 && lab.every(([a, c]) => a === 'true' ? c !== 'rgba(0, 0, 0, 0)' : c === 'rgba(0, 0, 0, 0)'), JSON.stringify(lab));
  ok('  오류 없음', p.errs.length === 0, p.errs.join(' | '));
  await p.context().close();
  // ⑨ 휴대폰
  p = await newPage(b, { viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true });
  const ph = await p.evaluate(() => { const tb = document.getElementById('topbar').getBoundingClientRect(), r = document.getElementById('themeBtn').getBoundingClientRect(), h = document.getElementById('helpBtn').getBoundingClientRect(); return { tbH: Math.round(tb.height), x0: r.left, x1: r.right, hx: h.left, w: innerWidth }; });
  ok('⑨ 휴대폰: [🎨]가 위 막대 한 줄 안·사용법 단추와 안 겹침', ph.tbH <= 64 && ph.x1 <= ph.hx && ph.x0 > 0, JSON.stringify(ph));
  await p.tap('#themeBtn'); await p.waitForTimeout(200);
  const pp = await p.evaluate(() => { const r = document.getElementById('themePop').getBoundingClientRect(); return { l: r.left, r: r.right, b: r.bottom, w: innerWidth, h: innerHeight, cols: getComputedStyle(document.getElementById('themeGrid')).gridTemplateColumns.split(' ').length }; });
  ok('  판이 화면 안 · 두 칸씩', pp.l >= 0 && pp.r <= pp.w && pp.b <= pp.h && pp.cols === 2, JSON.stringify(pp));
  await p.tap('#themePop .th-opt[data-k="cheongja"]'); await p.waitForTimeout(150);
  ok('  손가락으로 고르기', (await st(p)).pal === 'cheongja');
  await p.screenshot({ path: '/tmp/pwtheme-phone.png' });
  ok('  오류 없음', p.errs.length === 0, p.errs.join(' | '));
  await b.close();
  console.log(fail ? 'FAIL ' + fail : 'ALL OK');
  process.exit(fail ? 1 : 0);
})();
