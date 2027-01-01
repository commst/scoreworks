const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리
// 첫 접속 사용 안내(462번, src/start-guide.js) 그림: guide/{play,edit,perform,library}{,-m}.webp — -m은 휴대폰(390×560), 나머지는 넓은 화면(960×640). 파랑 번호는 여기서 화면 위에 얹어 함께 찍음
// 앱 화면이 바뀌면: python3 build.py 뒤 NODE_PATH=… node tools/manual/capguide.cjs [play|edit|perform|library …]
//   샘플: FRONTIER 대금 파트보 52f7f3f4 · 글꼴 $SW_ROOT/work/fonts(npm i pretendard @fontsource-variable/outfit) · Verovio $SW_ROOT/work/vrv
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), OUT = path.join(ROOT, 'guide/'), SM = __SWR + '/samples/', FONTS = __SWR + '/work/fonts/node_modules/', VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', only = process.argv.slice(2);
const PDF = '/tmp/FRONTIER_daegeum.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith('52f7f3f4')), PDF); fs.mkdirSync(OUT, { recursive: true });
const SRV = 'https://scoreworks.test.workers.dev', F = (n, i) => ({ id: String(i).repeat(40).slice(0, 40), name: n, size: 9e4, full: false, insts: ['대금'], inst: '대금', save: '대금' });
const SONGS = ['FRONTIER', '아름다운나라', '신뱃놀이', '연변목가'].map((s, i) => ({ folder: s, files: [F(s + '_대금.pdf', i + 1)], edits: [], save: ['대금'] }));
async function page(b, m, init) {
  const ctx = await b.newContext({ viewport: m ? { width: 390, height: 560 } : { width: 960, height: 640 }, deviceScaleFactor: 2, isMobile: !!m, hasTouch: !!m, colorScheme: 'light', locale: 'ko-KR', permissions: ['microphone'], reducedMotion: 'reduce' }), p = await ctx.newPage(), R = (u, h) => p.route(u, h);
  p.on('dialog', d => d.accept()); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await R(/^https:\/\/(?!cdn\.jsdelivr|fonts\.)/, r => r.abort());
  await R('https://commst.github.io/scoreworks/**', r => { const f = r.request().url().split('/scoreworks/')[1].split(/[?#]/)[0]; const fp = f ? path.join(ROOT, f) : path.join(ROOT, 'dist/index.html'); return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
  await R(SRV + '/**', r => r.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: JSON.stringify(/songs/.test(r.request().url()) ? { me: { id: 'm1', name: '하준', inst: '대금', leader: false }, songs: SONGS, v: 2 } : {}) }));
  await R('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'), contentType: 'text/javascript' }));
  await R('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => r.fulfill({ path: VRV + r.request().url().split('/dist/')[1], contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await R('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: "@font-face{font-family:'Outfit';font-weight:100 900;src:url(https://fonts.gstatic.com/outfit.woff2) format('woff2')}" }));
  await R('https://fonts.gstatic.com/**', r => r.fulfill({ path: FONTS + '@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2', contentType: 'font/woff2' }));
  await R('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/**', r => { const fp = FONTS + 'pretendard/dist/web/variable/' + r.request().url().split('/variable/')[1].replace('.min.css', '.css'); return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.abort(); });
  await p.addInitScript(o => { window.__pfNoFs = 1; for (const k of ['hapju-tips-edit', 'hapju-start-guide']) localStorage.setItem(k, '1'); for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); }, init || {});
  await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500); return p;
}
const open = async p => { await p.setInputFiles('#pdfInput', PDF); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 }); await p.waitForTimeout(1500); await p.evaluate(() => { const m = document.getElementById('msg'); if (m) m.style.display = 'none'; }); };
// 번호: [고를 곳, 가로(0~1), 세로(0~1), 밀기 x, y] — 그 단추의 자리에 동그라미
async function shot(p, n, marks) {
  const miss = await p.evaluate(ms => { const bad = []; ms.forEach((m, i) => { const e = [...document.querySelectorAll(m[0])].find(e => e.getClientRects().length); if (!e) { bad.push(m[0]); return; } const r = e.getBoundingClientRect(), d = document.createElement('div'); d.textContent = i + 1;
    d.style.cssText = `position:fixed;z-index:99999;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:#E5484D;color:#fff;font:700 15px/26px Pretendard Variable,sans-serif;text-align:center;box-shadow:0 0 0 2.5px #fff,0 2px 8px #0006;left:${Math.min(innerWidth - 17, Math.max(17, r.left + r.width * m[1] + (m[3] || 0)))}px;top:${Math.min(innerHeight - 17, Math.max(17, r.top + r.height * m[2] + (m[4] || 0)))}px`; document.body.append(d); }); return bad; }, marks);
  if (miss.length) console.log('없음', n, miss.join(' ')); const buf = await p.screenshot();
  const url = await p.evaluate(async d => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const k = Math.min(1, 1440 / i.width), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/webp', .8); }, buf.toString('base64'));
  const o = Buffer.from(url.split(',')[1], 'base64'); fs.writeFileSync(OUT + n + '.webp', o); console.log('찍음', n, o.length);
}
const DO = {
  async play(b, m) { const p = await page(b, m); await open(p); await p.evaluate(() => { document.getElementById('from').value = 37; document.getElementById('from').dispatchEvent(new Event('change', { bubbles: true })); }); await p.click('#playBtn'); await p.waitForTimeout(7000);
    await p.evaluate(() => { const m = document.getElementById('msg'); if (m) m.style.display = 'none'; }); await shot(p, 'play' + (m ? '-m' : ''), [['#playBtn', .5, 0], ['#dockSpd', .5, 0, 0, -12], ['.sv-hl', 1, 1, 10, 6]]); },
  async edit(b, m) { const p = await page(b, 0); await p.setViewportSize(m ? { width: 560, height: 804 } : { width: 1230, height: 820 }); await open(p); await p.evaluate(() => [...document.querySelectorAll('.view-switch button')].find(b => /인식 악보/.test(b.textContent)).click()); await p.waitForTimeout(500); await p.evaluate(() => document.getElementById('svEdit').click()); await p.waitForFunction(() => { const s = window.__recState && window.__recState(); return s && s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars; }, null, { timeout: 25000 }); await p.waitForTimeout(1500);
    const n = await p.evaluate(() => { for (const id of window.__ed.ids().filter(i => /_R\d+$/.test(i) && +i.split('_')[2] >= 12)) { const el = document.querySelector(`#recWrap g.note[data-id^="${id}_"]`); if (!el) continue; el.scrollIntoView({ block: 'center' }); const r = (el.querySelector('.notehead') || el).getBoundingClientRect(); if (r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } return null; });
    await p.mouse.click(n.x, n.y); await p.waitForTimeout(600); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(2500); await p.evaluate(() => { const m = document.getElementById('msg'); if (m) m.style.display = 'none'; });
    await shot(p, 'edit' + (m ? '-m' : ''), [['#svModeSw', .5, 1, 0, 8], ['#edPal', .5, 0], ['#edSaveBtn', 1, 1]]); },
  async perform(b, m) { const p = await page(b, m, { 'hapju-perform': JSON.stringify({ v: 2, src: 'mic' }) }); await open(p); await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 60000 }); await p.waitForTimeout(1500); await p.waitForFunction(() => window.__pf.PF.mst === 'tap', null, { timeout: 40000 }); await p.click('#pfRec'); await p.waitForTimeout(2500); await p.evaluate(() => { window.__pf.from(window.__st.bars.findIndex(b => b.number === 15)); window.__pf.goNow(); document.getElementById('pfToast').style.visibility = 'hidden'; }); await p.waitForTimeout(700); await p.waitForFunction(() => /듣는 중/.test(document.getElementById('pfMicTxt').textContent), null, { timeout: 15000, polling: 50 });
    await shot(p, 'perform' + (m ? '-m' : ''), [['#pfPlay', .5, 0, 0, -14], ['#pfStage', .5, .45], ['#pfRec', .5, 0, 0, -14]]); },
  async library(b, m) { const p = await page(b, m, { 'hapju-ps-me': JSON.stringify({ srv: SRV, code: 'x'.repeat(24), id: 'm1', name: '하준', inst: '대금', leader: false }), 'hapju-ps-guide': '{"member":1}' }); await p.waitForFunction(() => window.__ps.S.at > 0); await p.waitForTimeout(700);
    await shot(p, 'library' + (m ? '-m' : ''), [['#lvTabLib', .12, 0], ['#psView .lib-go', 0, .15], ['#lvTabFiles', .9, 0]]); }
};
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const r = await Promise.allSettled(Object.keys(DO).filter(k => !only.length || only.includes(k)).flatMap(k => [0, 1].map(m => DO[k](b, m).catch(e => { console.log('FAIL', k, m, e.message); throw e; }))));
  await b.close(); process.exit(r.some(x => x.status === 'rejected') ? 1 : 0);
})();
