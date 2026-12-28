const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 사용설명서 19장 '화면 색 테마' 그림: 76_theme_pop(위 막대 [🎨]와 고르는 판) · 77_theme_all(다섯 테마 화면 한눈에)
// NODE_PATH=/opt/npm-tools/node_modules node tools/manual/mancap14.cjs          모두
// ONLY=76_theme_pop node tools/manual/mancap14.cjs                                일부만
//   글꼴: $SW_ROOT/work/fonts에서 npm i pretendard@1.3.9 @fontsource-variable/outfit
//   샘플: FRONTIER 총보 9203ad49
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const SM = process.env.SAMPLES || __SWR + '/samples/', pre = '9203ad49', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const O = path.resolve(__dirname, 'img') + '/', HTML = 'file://' + path.resolve(process.env.HTML || path.join(__dirname, '../../dist/index.html'));
const FONTS = __SWR + '/work/fonts/node_modules/';
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), want = (...n) => !ONLY.length || n.some(x => ONLY.includes(x));
const TH = [['hanji', '한지'], ['cheongja', '청자'], ['hongmae', '홍매'], ['meok', '먹'], ['nam', '남색 밤']];
async function fontRoutes(p) {
  await p.route(/^https:\/\/(?!cdn\.jsdelivr|fonts\.)/, r => r.abort());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: "@font-face{font-family:'Outfit';font-weight:100 900;font-display:swap;src:url(https://fonts.gstatic.com/outfit.woff2) format('woff2')}" }));
  await p.route('https://fonts.gstatic.com/**', r => r.fulfill({ path: FONTS + '@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2', contentType: 'font/woff2' }));
  await p.route('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/**', r => { const fp = FONTS + 'pretendard/dist/web/variable/' + r.request().url().split('/variable/')[1].replace('.min.css', '.css'); return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
}
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'ko-KR' });
  const p = await ctx.newPage(); p.on('dialog', d => d.accept()); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); } catch (e) {} });
  await fontRoutes(p);
  await p.goto(HTML); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.click('#viewScore'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const m = document.getElementById('sideMode'); if (m) { m.value = 'push'; m.dispatchEvent(new Event('change', { bubbles: true })); } }); await p.waitForTimeout(400);
  await p.evaluate(() => { const s = document.getElementById('sideTgl'); if (s && s.getAttribute('aria-expanded') === 'false') s.click(); }); await p.waitForTimeout(600);
  await p.evaluate(() => { const t = document.getElementById('tab-inst'); t && t.click(); }); await p.waitForTimeout(800);
  const shots = [];
  for (const [k] of TH) { await p.evaluate(k => window.__theme.set(k), k); await p.waitForTimeout(300); shots.push((await p.screenshot({ type: 'jpeg', quality: 88, scale: 'css' })).toString('base64')); }
  if (want('76_theme_pop')) {   // 청자를 고른 판 + 위 막대 오른쪽
    await p.evaluate(() => window.__theme.set('cheongja')); await p.click('#themeBtn'); await p.waitForTimeout(400);
    const a = await p.locator('#themePop').boundingBox(), c = await p.locator('#themeBtn').boundingBox();
    const x0 = Math.min(a.x, c.x) - 24, y0 = 0, x1 = 1280, y1 = a.y + a.height + 16;
    await p.screenshot({ path: O + '76_theme_pop.png', clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } }); console.log('  찍음 76_theme_pop');
    await p.keyboard.press('Escape');
  }
  await p.evaluate(() => window.__theme.set('auto'));
  if (want('77_theme_all')) {   // 다섯 테마를 3 + 2 칸으로
    const q = await ctx.newPage(); await fontRoutes(q);
    const card = (s, n) => `<figure><img src="data:image/jpeg;base64,${s}"><figcaption>${n}</figcaption></figure>`;
    await q.setContent(`<style>@font-face{font-family:P;src:url(https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/woff2/PretendardVariable.woff2)}body{margin:0;padding:16px;background:#fff;font-family:P,sans-serif;width:1248px}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}figure{margin:0}img{width:100%;display:block;border-radius:8px;box-shadow:0 0 0 1px rgba(0,0,0,.12)}figcaption{margin-top:6px;font-size:17px;font-weight:700;text-align:center;color:#1B1F2A}</style><div class="g">${TH.map((x, i) => card(shots[i], x[1])).join('')}</div>`);
    await q.evaluate(() => document.fonts.ready); await q.waitForTimeout(500);
    await q.locator('.g').screenshot({ path: O + '77_theme_all.png' }); console.log('  찍음 77_theme_all');
  }
  await b.close();
})();
