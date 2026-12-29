const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 388번: 연주모드 화면 시험 — 가짜 마이크(크롬 --use-file-for-fake-audio-capture)로 WAV를 들려주고 자동 넘김·지금 마디를 봄
// node test/pwperform.cjs <접두어> <마이크 WAV|-> [pc|ipad|phone] [듣기: all|줄 번호] [그림 접두어] [초]   (389번: LOOK=prn:대금 이면 총보에서 뽑은 내 파트를 보며)
//   예: node test/pwperform.cjs 9203ad49 /tmp/pfeval/s100.wav pc all /tmp/pf_pc 40
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const [pre, wav, dev = 'pc', hear = 'all', shot = '', secs = '30'] = process.argv.slice(2), SM = __SWR + '/samples/';
const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
(async () => {
  const args = ['--autoplay-policy=no-user-gesture-required'];
  if (wav !== '-') args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav + '%noloop');
  const b = await chromium.launch({ args });
  const ctxo = dev === 'ipad' ? { ...devices['iPad Pro 11'] } : dev === 'phone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 800 } };
  const ctx = await b.newContext({ ...ctxo, permissions: ['microphone'] }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); });
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  // 연주모드 들어가기: 단추가 보이면 누르고, 휴대폰 등 접힌 곳이면 시험 길로
  const vis = await p.evaluate(() => { const b = document.getElementById('svPerform'); return !!(b && b.offsetParent); });
  await p.evaluate(() => { localStorage.setItem('hapju-perform', JSON.stringify({ src: 'hand' })); });
  if (vis) await p.click('#svPerform'); else await p.evaluate(() => window.__pf.enter());
  await p.waitForFunction(() => window.__pf.PF.on && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 30000 });
  console.log('들어감 · 단추', vis ? '누름' : '시험 길', '· 쪽', await p.evaluate(() => window.__pf.PF.pages.length));
  if (process.env.LOOK) { const t1 = Date.now(); await p.evaluate(v => window.__pf.look(v), process.env.LOOK); await p.waitForFunction(() => window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); console.log('보는 악보', await p.evaluate(() => window.__pf.PF.V.kind + ':' + window.__pf.PF.V.name + ' · 쪽 ' + window.__pf.PF.pages.length), ((Date.now() - t1) / 1000).toFixed(1) + '초'); }   // 389번: LOOK=prn:대금 · pdf:대금
  if (hear !== 'all') await p.evaluate(h => window.__pf.hear(h), hear);
  const t0 = Date.now(); await p.evaluate(() => window.__pf.ensureRef()); console.log('기준 소리', ((Date.now() - t0) / 1000).toFixed(1) + '초', await p.evaluate(() => window.__pf.PF.hear));
  const snap = () => p.evaluate(() => { const P = window.__pf.PF, o = window.__pf.order(), k = P.pos ? o[P.pos.i] : null; return { bar: k != null ? window.__st.bars[k].number : null, f: P.pos ? +P.pos.f.toFixed(2) : null, view: P.vkey, st: P.mst, rest: document.getElementById('pfRest').hidden ? '' : document.getElementById('pfRest').textContent, wait: document.getElementById('pfWait').hidden ? '' : document.getElementById('pfWaitN').textContent + ' · ' + document.getElementById('pfWaitT').textContent, txt: document.getElementById('pfMicTxt').textContent, lvl: +P.lvl.toFixed(2) }; });
  if (wav !== '-') { await p.click('#pfSrc button[data-src="mic"]', { force: true }).catch(() => p.evaluate(() => document.querySelector('#pfSrc button[data-src="mic"]').click())); }
  await p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); });
  if (wav !== '-') { await p.waitForFunction(() => window.__pf.PF.mst === 'tap' && window.__pf.PF.trk, null, { timeout: 60000 }).catch(() => {}); await p.evaluate(() => document.getElementById('pfPlay').click()); }   // 438번: 요즘 흐름(동그란 ▶ → 악기 소리가 들어오면 출발)에 맞춤 — WAV 앞에 조용한 10초쯤을 둘 것
  const log = []; const T = +secs, s0 = Date.now(); let n = 0;
  while ((Date.now() - s0) / 1000 < T) {
    await p.waitForTimeout(1000); const s = await snap(); s.t = Math.round((Date.now() - s0) / 1000); log.push(s); console.log(JSON.stringify(s));
    if (shot && (s.t === 4 || s.t === Math.round(T * 0.5) || s.t === T - 1)) { await p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); }); await p.screenshot({ path: `${shot}_${String(++n).padStart(2, '0')}_${s.t}s.png` }); }
  }
  fs.writeFileSync((shot || '/tmp/pwperform') + '.log.json', JSON.stringify(log));
  const views = new Set(log.map(x => x.view)); console.log('바뀐 보기', views.size, [...views].join(' / '), '오류', errs.length);
  await b.close();
  if (errs.length) process.exit(1);
})();
