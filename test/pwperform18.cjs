const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 436번: 손짓으로 쪽 넘기기 — 진짜 손 찾기 도구(MediaPipe) + 가짜 카메라 영상($SW_ROOT/gest — 만드는 법은 test/pwgest-mkvid.py). 처음엔 꺼짐 · 켜면 카메라·도구 · 설정 창에서는 알아보기만 · 쪽만 넘김 · 화면 만지는 동안·메모 중엔 안 넘김 · 나가면 카메라 꺼짐 · 다시 들어가면 저절로 · 허락 안 하면 안내
// node test/pwperform18.cjs [총보 접두어=9203ad49] [그림 접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', shot = ''] = process.argv.slice(2), SM = __SWR + '/samples/', G = __SWR + '/gest/';
if (!fs.existsSync(G + 'hand.y4m')) { console.log('건너뜀: ' + G + 'hand.y4m 없음(test/pwgest-mkvid.py)'); process.exit(2); }
const pick = pre => { const t = '/tmp/pick-' + pre + '-18.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const cors = { 'access-control-allow-origin': '*' }; let lib = 0;
// 도구는 일꾼(Worker)이 받아 page.route로 바꿔 끼울 수 없어 이 컴퓨터 서버에서(window.__pfGestSrc). 파일로 연 앱(file://)에서는 브라우저가 이런 일꾼을 막아 앱도 서버로 엶
const srv = require('http').createServer((q, r) => { if (q.url === '/') { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(path.resolve('dist/index.html'))); return; } if (!/^\/(vision|wasm|hand\.task)/.test(q.url)) { r.writeHead(404); r.end(); return; } lib++; const f = q.url === '/hand.task' ? G + 'hand.task' : G + 'package' + q.url; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { ...cors, 'content-type': f.endsWith('.wasm') ? 'application/wasm' : /js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); r.end(b); }); }).listen(0);
async function open(b, perms, cfg) {
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, permissions: perms }), p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await ctx.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, headers: cors }); });
  await ctx.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(u => { window.__pfGestSrc = { lib: u + '/', model: u + '/hand.task' }; }, 'http://localhost:' + srv.address().port); await p.addInitScript(o => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); if (!localStorage.getItem('hapju-perform')) localStorage.setItem('hapju-perform', JSON.stringify(o)); const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.__cams = []; navigator.mediaDevices.getUserMedia = c => g(c).then(s => { if (c.video) window.__cams.push(s); return s; }); }, cfg);
  await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('http://localhost:' + srv.address().port + '/'); await p.waitForFunction(() => window.__appReady === 'ok'); await p.setInputFiles('#pdfInput', pick(preS));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(500); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(300); };
const G1 = p => p.evaluate(() => { const g = window.__pf.GS, P = window.__pf.PF; return { s: g.s, n: g.n, hitT: g.hitT, hit: g.hit, page: P.view.slots[0].page, note: document.getElementById('pfGestT').textContent, noteOn: !document.getElementById('pfGestT').hidden, live: window.__cams.filter(s => s.getTracks().some(t => t.readyState === 'live')).length, cams: window.__cams.length }; });
const hit = (p, from) => p.waitForFunction(t => window.__pf.GS.hitT > t, from, { timeout: 25000 }).then(() => G1(p));
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + G + 'hand.y4m'] });
  let p = await open(b, ['camera'], { v: 2, src: 'hand' }); await enter(p); let s = await G1(p);
  ok(s.s === 'off' && s.cams === 0 && lib === 0 && !s.noteOn, '처음엔 꺼짐 — 카메라도 도구도 받지 않음');
  await p.evaluate(() => { window.__pf.turn(1); window.__pf.turn(1); window.__pf.turn(1); window.__pf.setOpen(true); }); await p.waitForTimeout(300); await p.evaluate(() => document.getElementById('pfGest').click());
  await p.waitForFunction(() => window.__pf.GS.s === 'on', null, { timeout: 40000 }); s = await G1(p); ok(s.live === 1 && s.noteOn, `켜면 카메라·손 찾기 도구(${s.note})`);
  const pg0 = s.page; s = await hit(p, 0); await p.waitForTimeout(450); s = await G1(p); ok(s.page === pg0 && /알아봤어요/.test(s.note), `설정 창에서는 알아본 것만 보여 주고 넘기지 않음(${s.note})`);
  if (shot) await p.screenshot({ path: shot + '_set.png' });
  await p.evaluate(() => window.__pf.setOpen(false)); let seen = 0, right = 0;
  for (let k = 0; k < 4; k++) { const a = await G1(p); let c = await hit(p, a.hitT); await p.waitForTimeout(450); c = await G1(p); seen++; if (c.page - a.page === c.hit) right++; if (shot && !k) await p.screenshot({ path: shot + '_turn.png' }); }
  ok(right === 4, `젓는 쪽대로 넘김(왼쪽 = 다음, 오른쪽 = 앞) ${right}/${seen}`);
  s = await G1(p); const t0 = Date.now(); await p.waitForTimeout(3000); const s3 = await G1(p), fps = (s3.n - s.n) / ((Date.now() - t0) / 1000); ok(fps > 5, `손 보기 ${fps.toFixed(1)}장/초`);
  // 화면을 만지는 동안(1.5초)·메모 중
  { const a = await G1(p); await p.evaluate(() => { window.__tp = setInterval(() => { window.__pf.PF.tapT = Date.now(); }, 50); }); await hit(p, a.hitT); await p.waitForTimeout(450); const c = await G1(p); await p.evaluate(() => { clearInterval(window.__tp); window.__pf.PF.tapT = 0; }); ok(c.page === a.page && c.hitT > a.hitT, '화면을 만지는 동안의 손짓은 넘기지 않음'); }
  { await p.evaluate(() => document.getElementById('pfMemoBtn').click()); await p.waitForTimeout(200); const a = await G1(p), memo = await p.evaluate(() => window.__pf.PF.memo); await hit(p, a.hitT); await p.waitForTimeout(450); const c = await G1(p); ok(memo && c.page === a.page, '메모 쓰는 중에는 넘기지 않음'); await p.keyboard.press('Escape'); }
  await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(300); s = await p.evaluate(() => ({ s: window.__pf.GS.s, w: !!window.__pf.GS.w, live: window.__cams.filter(x => x.getTracks().some(t => t.readyState === 'live')).length })); ok(s.s === 'off' && !s.w && s.live === 0, '나가면 카메라·도구 꺼짐');
  await enter(p); await p.waitForFunction(() => window.__pf.GS.s === 'on', null, { timeout: 40000 }); s = await G1(p); ok(s.live === 1, '다시 들어가면 저절로 켜짐(기억)');
  await p.evaluate(() => window.__cams[window.__cams.length - 1].getTracks()[0].dispatchEvent(new Event('ended'))); await p.waitForTimeout(200); s = await G1(p); ok(/끊겼어요/.test(s.note) && s.live === 0, `카메라가 끊기면 안내하고 쉼(${s.note})`);
  const pgx = s.page; await p.evaluate(() => window.__pf.turn(1)); await p.waitForTimeout(200); ok((await G1(p)).page !== pgx, '그래도 손으로 넘김'); ok(!p.errs.length, '오류 없음'); await p.context().close();
  // 허락 안 함
  const l0 = lib;
  p = await open(b, [], { v: 2, src: 'hand', gest: true }); await p.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); }); await enter(p); await p.waitForTimeout(400); s = await G1(p); ok(/허락되지 않았어요/.test(s.note) && lib === l0, `허락 안 하면 안내만(${s.note})`); ok(!p.errs.length, '오류 없음');
  await b.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
