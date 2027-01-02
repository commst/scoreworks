const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리
// 463번: 연습 녹음 버그 — 시작하는 사이 나가기 · 이름 고치고 바로 자르기 · 끝 안내를 둔 채 새 녹음 · 화면 꺼짐(마이크가 막힌 동안) 시각 · 첫 도막이 아주 짧고 소리 틀이 다른 녹음 · 남은 녹음 안내가 연주 중 악보를 가림
// node test/pwperform28.cjs [파트보 접두어=52f7f3f4]   (HTML=다른 판으로 견주기)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), { execFileSync: X } = require('child_process');
const [pre = '52f7f3f4', shot] = process.argv.slice(2), SM = __SWR + '/samples/', T0 = Date.now();
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m + ` [${((Date.now() - T0) / 1000).toFixed(0)}]`); if (!c) bad++; };
const near = (a, b, e) => Math.abs(a - b) <= e, W = '/tmp/pf463.wav';
X('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=440:d=4', '-f', 'lavfi', '-i', 'sine=f=880:d=4', '-filter_complex', '[0][1]concat=n=2:v=0:a=1,aresample=48000,volume=3', '-ac', '1', W]);
async function open(ctx, perf) {
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; window.__recMs = 500; if (o.mime) window.__recMime = o.mime; localStorage.setItem('hapju-tips-test', '1'); if (!localStorage.getItem('hapju-perform')) localStorage.setItem('hapju-perform', JSON.stringify(o)); }, { ...perf, mime: process.env.REC_MIME || '' });
  await p.goto('file://' + path.resolve(process.env.HTML || 'dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok'); await p.setInputFiles('#pdfInput', pick(pre));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 }); await p.waitForTimeout(500);
  return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 60000 }); await p.waitForTimeout(400); };
const txt = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return e && e.offsetParent !== null ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, s);
const all = p => p.evaluate(() => window.__rec.all()), vis = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }, s);
const snap = async (p, n) => { if (shot) { fs.mkdirSync(shot, { recursive: true }); await p.screenshot({ path: `${shot}/${n}.png` }); } };
const wait = async (p, f, a, t = 8000) => { const e = Date.now() + t; for (;;) { if (await p.evaluate(f, a).catch(() => false)) return true; if (Date.now() > e) return false; await p.waitForTimeout(40); } };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + W] });
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, permissions: ['microphone'], acceptDownloads: true });
  await ctx.addInitScript(() => { window.__streams = []; const md = navigator.mediaDevices, g = md.getUserMedia.bind(md); md.getUserMedia = c => g(c).then(s => { window.__streams.push(s); return s; }); });
  const live = p => p.evaluate(() => window.__streams.filter(s => s.getAudioTracks().some(t => t.readyState === 'live')).length);
  let p = await open(ctx, { v: 2, src: 'hand' }); await enter(p);
  // ① 마이크를 받자마자 나가기
  await p.evaluate(() => { const md = navigator.mediaDevices, g = md.getUserMedia; window.__gum = g; md.getUserMedia = c => g(c).then(s => { setTimeout(() => window.__pf.exit(true), 0); return s; }); window.__rec.start(); });
  await p.waitForTimeout(1500); ok(await live(p) === 0 && await p.evaluate(() => !window.__rec.REC.r), `시작하는 사이 나가면 마이크·녹음이 남지 않음(켜진 마이크 ${await live(p)})`); ok((await all(p)).length === 0, '빈 녹음도 남지 않음');
  await p.evaluate(() => { navigator.mediaDevices.getUserMedia = window.__gum; if (window.__rec.REC.r) return window.__rec.stop('exit'); }); await enter(p); const n0 = (await all(p)).length;
  // ② 이름을 고치고 (칸에서 나오지 않은 채) 바로 [앞뒤 자르기]
  await p.click('#pfRec'); await wait(p, () => window.__rec.t() > 2.5); await p.evaluate(() => window.__rec.stop('user')); await wait(p, () => !document.getElementById('pfRecDone').hidden);
  await p.evaluate(() => { document.getElementById('pfRecNm').value = '새 이름'; document.getElementById('pfRecCut').click(); }); await wait(p, () => document.querySelector('.rc-wave')); ok(/^새 이름 · /.test(await txt(p, '#pfRecSub')), `이름 고치고 바로 자르기: ${await txt(p, '#pfRecSub')}`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); await p.evaluate(() => { document.getElementById('pfRecNm').value = '둘째 이름'; document.getElementById('pfRecSave').click(); }); await wait(p, () => document.getElementById('pfRecFn')); ok(await p.inputValue('#pfRecFn') === '둘째 이름', '이름 고치고 바로 파일로 저장: ' + await p.inputValue('#pfRecFn')); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // ③ 끝 안내를 둔 채 새 녹음
  await p.click('#pfRec'); await wait(p, () => window.__rec.t() > 2); ok(!await vis(p, '#pfRecDone'), '새 녹음을 시작하면 앞 녹음의 끝 안내는 접힘');
  // ④ 화면이 꺼진 6초 동안 마이크가 막힘(전화) → 켜지면 시각이 뒤로 가지 않고 소리 그림도 맞음
  const hide = (p, h) => p.evaluate(h => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' }); const R = window.__rec.REC.r, t = R.st.getAudioTracks()[0]; Object.defineProperty(t, 'muted', { configurable: true, get: () => h }); t.enabled = !h; const ac = R.tap.ac; if (h) { ac.resume0 = ac.resume; ac.resume = () => Promise.resolve(); ac.suspend(); } else if (ac.resume0) { ac.resume = ac.resume0; ac.resume(); } if (h) R.seg.mr.pause(); document.dispatchEvent(new Event('visibilitychange')); return window.__rec.t(); }, h);
  await wait(p, () => window.__rec.t() > 4); const a = await hide(p, true); await p.waitForTimeout(6000); await hide(p, false); await p.waitForTimeout(1000); const c = await p.evaluate(() => window.__rec.t()); ok(c > a - .3 && c < a + 3.2, `화면 꺼짐 뒤 시각 ${a.toFixed(1)} → ${c.toFixed(1)}초(뒤로 가지 않음)`); ok(/녹음되지 않았어요/.test(await txt(p, '#pfRecNote')), await txt(p, '#pfRecNote'));
  await p.waitForTimeout(2500); await p.evaluate(() => window.__rec.stop('user')); await wait(p, () => !document.getElementById('pfRecDone').hidden); const r = (await all(p))[0], pk = await p.evaluate(id => window.__rec.load(id).then(D => [...D.pk]), r.id), quiet = pk.slice(Math.round((a + 1.6) * 20), -4).filter(v => v < 5).length / 20;
  ok(quiet < 1.5 && Math.abs(pk.length / 20 - r.dur) < 1.5, `꺼짐 뒤 소리 그림이 비지 않음(빈 곳 ${quiet.toFixed(1)}초 · 그림 ${(pk.length / 20).toFixed(1)}초 / 소리 ${r.dur.toFixed(1)}초)`);
  // ⑤ 첫 도막 0.3초(WebM) + 둘째 도막 6초(AAC) — 시작하자마자 이어폰을 바꾼 것
  X('ffmpeg', ['-v', 'error', '-y', '-i', W, '-t', '0.3', '-c:a', 'libopus', '/tmp/pf463.webm']); X('ffmpeg', ['-v', 'error', '-y', '-i', W, '-t', '6', '-c:a', 'aac', '/tmp/pf463.m4a']);
  const put = (id, name, L) => p.evaluate(async ([id, name, L]) => { const db = await new Promise(z => { const q = indexedDB.open('hapju-rec', 1); q.onsuccess = () => z(q.result); }), t = db.transaction(['r', 'c'], 'readwrite'); L.forEach((x, i) => t.objectStore('c').put({ b: Uint8Array.from(atob(x), c => c.charCodeAt(0)).buffer, s: i, p: new Uint8Array(0) }, id + '|00000' + (i + 1))); t.objectStore('r').put({ id, name, at: Date.now(), mime: 'audio/mp4', ext: 'm4a', live: true, upd: Date.now() - 60000, T: 6, dur: 0, size: 9, n: L.length, segs: L.length, takes: [], saved: false }); await new Promise(z => { t.oncomplete = z; }); db.close(); }, [id, name, L]);
  const B = f => fs.readFileSync(f).toString('base64'); await put('Rtest1', '짧은 첫 도막', [B('/tmp/pf463.webm'), B('/tmp/pf463.m4a')]); await p.evaluate(() => window.__pf.exit(true)); await enter(p); await wait(p, () => /지난번/.test(document.getElementById('pfRecNote').textContent)); await p.click('#pfRecNote .pf-pri'); await p.waitForTimeout(700);
  const q = (await all(p)).find(m => m.name.startsWith('짧은 첫 도막')); ok(q && !q.live && near(q.dur, 6, .2), `첫 도막이 아주 짧아도 뒤 녹음은 남음(${q ? q.dur.toFixed(1) + '초' : '지워짐'})`);
  // ⑥ 남은 녹음 안내는 연주하는 동안 접힘(빠르기대로)
  await put('Rtest2', '남은 것', [B('/tmp/pf463.m4a')]); await p.evaluate(() => { window.__pf.exit(true); localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'beat' })); }); await enter(p); ok(await wait(p, () => !document.getElementById('pfRecNote').hidden), '남은 녹음 안내'); await p.keyboard.press(' ');
  ok(await wait(p, () => document.getElementById('pfRecNote').hidden, null, 20000), '연주를 시작하면 안내가 접힘'); ok((await all(p)).some(m => m.id === 'Rtest2'), '남은 녹음은 그대로(다음에 들어올 때 또 물음)');
  // ⑦ 빠르기대로에서 마디를 눌러 시작해도 '▶ 시작하면 녹음도 함께'
  await p.evaluate(() => { const P = window.__pf; P.exit(true); localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'beat', recAuto: true })); }); await enter(p);
  await p.evaluate(() => window.__pf.from(4)); ok(await wait(p, () => window.__rec.t() > .5), '마디를 눌러 시작해도 녹음이 함께 시작'); await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(600);
  ok(!p.errs.length, '오류 없음'); await b.close(); console.log(bad ? `FAIL ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
})();
