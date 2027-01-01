const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 357번 시험(기능 ⑤): 인터넷 없이 쓰기 — 배포본(index.html + sw.js)을 commst.github.io 주소로 띄워 서비스 워커가 앱·pdf.js·녹음을 기억하는지,
// 인터넷을 끊은 뒤(모든 요청 실패) 새로 고쳐도 앱이 열리고 다른 PDF를 읽고 재생하는지. 홈 화면 아이콘(manifest·PNG)도. 368번: 사용설명서 PDF도
// NODE_PATH=/opt/npm-tools/node_modules node test/pwoffline.cjs
const { chromium } = require('playwright'); const fs = require('fs');
const SM = __SWR + '/samples/', REPO = __SWR + '/scoreplay/', VRV = __SWR + '/work/vrv/node_modules/verovio/dist/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const A = pick('9203ad49'), B = pick('1aeefe07');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'allow' });
  await ctx.addInitScript(() => { try { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true }); } catch (e) {} });
  let netN = 0;
  const online = async () => {
    await ctx.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { netN++; const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
    await ctx.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { netN++; const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
    await ctx.route('https://commst.github.io/scoreworks/**', r => { netN++; const f = r.request().url().split('/scoreworks/')[1].split('?')[0] || 'index.html'; const fp = REPO + f;
      const ct = /\.js$/.test(f) ? 'text/javascript' : /\.json$/.test(f) ? 'application/json' : /\.webmanifest$/.test(f) ? 'application/manifest+json' : undefined;
      if (f === 'manual.pdf' && fs.existsSync(fp)) { const rg = r.request().headers()['range'], buf = fs.readFileSync(fp), h = { etag: '"m1"', 'accept-ranges': 'bytes' };   // 368번: PDF 보기처럼 쪼개 받기(206)
        if (rg) { const m = /bytes=(\d+)-(\d*)/.exec(rg), a = +m[1], z = m[2] ? +m[2] : buf.length - 1; return r.fulfill({ status: 206, body: buf.subarray(a, z + 1), contentType: 'application/pdf', headers: { ...h, 'content-range': `bytes ${a}-${z}/${buf.length}` } }); }
        return r.fulfill({ status: 200, body: buf, contentType: 'application/pdf', headers: h }); }
      return fs.existsSync(fp) ? r.fulfill({ path: fp, contentType: ct }) : r.fulfill({ status: 404, body: '' }); });
    await ctx.route(/^https:\/\/(?!cdn\.jsdelivr\.net\/npm\/(pdfjs-dist|verovio)|commst\.github\.io)/, r => r.abort());
  };
  await online();
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForFunction(() => window.__appReady === 'ok');
  ok('서비스 워커가 화면을 맡음', await p.evaluate(() => !!navigator.serviceWorker.controller));
  const head = await p.evaluate(async () => { const m = await (await fetch('manifest.webmanifest')).json(); const i = new Image(); i.src = document.querySelector('link[rel=apple-touch-icon]').href; await i.decode(); return { name: m.name, disp: m.display, icons: m.icons.length, apple: i.naturalWidth }; });
  ok('홈 화면 앱: manifest + PNG 아이콘(180px)', head.name === 'ScoreWorks Studio' && head.disp === 'standalone' && head.icons === 3 && head.apple === 180, JSON.stringify(head));
  const load = async f => { await p.setInputFiles('#pdfInput', f); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome'), null, { timeout: 150000 }); await p.waitForTimeout(1200); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); }); };
  await load(A);
  await p.click('#playBtn'); await p.waitForFunction(() => /\d+\s*마디/.test(document.getElementById('nowText').textContent), null, { timeout: 90000 }); await p.waitForTimeout(600); await p.click('#playBtn');
  const C = await p.evaluate(async () => { const out = {}; for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).map(r => r.url.replace(/^.*\//, '')); return out; });
  const ck = Object.keys(C);
  ok('기억: 앱·pdf.js·녹음', ck.includes('sw-app-1') && C['sw-app-1'].includes('') && C['sw-cdn-1'].includes('pdf.min.mjs') && C['sw-cdn-1'].includes('pdf.worker.min.mjs') && ck.some(k => k.startsWith('sw-banks-') && C[k].includes('perc.json') && C[k].some(u => /\.mp3$/.test(u))), JSON.stringify(C).slice(0, 400));
  // 368번: 사용설명서 — PDF 보기처럼 쪼개 받은(206) 뒤에도 통째로 기억해 둠
  const mr = await p.evaluate(async () => { const r = await fetch('manual.pdf', { headers: { Range: 'bytes=0-1023' } }); return r.status; });
  await p.waitForFunction(async () => { const c = await caches.open('sw-app-1'), h = await c.match('manual.pdf'); return !!h && h.status === 200; }, null, { timeout: 20000, polling: 500 }).catch(() => {});
  const mc = await p.evaluate(async () => { const c = await caches.open('sw-app-1'), h = await c.match('manual.pdf'); return h ? { st: h.status, n: (await h.arrayBuffer()).byteLength } : null; });
  const mlen = fs.statSync(REPO + 'manual.pdf').size;
  ok('사용설명서: 쪼개 받기(206)는 그대로 넘기고, 통째로(200) 따로 기억', mr === 206 && mc && mc.st === 200 && mc.n === mlen, JSON.stringify({ mr, mc, mlen }));
  // 인터넷 끊기
  await ctx.unrouteAll({ behavior: 'ignoreErrors' }); netN = 0; let tried = 0;
  await ctx.route('**', r => { tried++; r.abort('internetdisconnected'); });
  await p.reload(); await p.waitForFunction(() => window.__appReady === 'ok', null, { timeout: 30000 }).catch(() => {});
  ok('인터넷 없이 새로 고쳐도 앱이 열림', await p.evaluate(() => window.__appReady === 'ok'), 'tried ' + tried);
  const mo = await p.evaluate(async () => { try { const r = await fetch('manual.pdf', { headers: { Range: 'bytes=0-1023' } }); const b = await r.arrayBuffer(); return { st: r.status, n: b.byteLength, pdf: new TextDecoder().decode(b.slice(0, 5)) }; } catch (e) { return { err: e.message }; } });
  ok('인터넷 없이 사용설명서 열림(기억한 판 통째로)', mo.st === 200 && mo.n === mlen && mo.pdf === '%PDF-', JSON.stringify(mo));
  await p.evaluate(() => document.getElementById('helpBtn').click()); await p.waitForFunction(() => document.getElementById('hvWait').textContent === '', null, { timeout: 11000 }).catch(() => {});   // 448번: 한 번도 안 연 HTML 설명서도(앱을 처음 열 때 미리 받음)
  const hf = p.frames().find(f => /\/manual\//.test(f.url())); ok('인터넷 없이 [? 사용법] 설명서 열림', !!hf && await hf.isVisible('#v-home h1').catch(() => false)); await p.evaluate(() => document.getElementById('helpClose').click());
  await p.waitForTimeout(3000);   // 같은 탭이면 열어 둔 악보를 다시 읽음
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  if (!(await p.evaluate(() => document.body.classList.contains('welcome')))) { await p.click('#filesBtn').catch(() => {}); await p.waitForTimeout(300); }
  await load(B);
  ok('인터넷 없이 다른 PDF를 읽음', /아름다운|pick-1aeefe07/.test(await p.textContent('#fileName')), await p.textContent('#fileName'));
  if (await p.isVisible('#loadView')) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
  await p.click('#playBtn'); await p.waitForFunction(() => /\d+\s*마디/.test(document.getElementById('nowText').textContent), null, { timeout: 90000 }).catch(() => {});
  const now = await p.textContent('#nowText'), syn = await p.evaluate(() => /합성음|녹음을 받지 못/.test(document.getElementById('msg').textContent + (document.getElementById('playErr') || { textContent: '' }).textContent));
  ok('인터넷 없이 재생(기억한 녹음)', /\d+\s*마디/.test(now) && !syn, now);
  ok('페이지 오류 0', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? 'FAILS ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
