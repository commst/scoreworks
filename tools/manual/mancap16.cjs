const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리
// 사용설명서 17-8 '연습 녹음'(459번) 그림: 82_rec_pause(멈춤 카드 + 녹음 중) · 83_rec_trim(앞뒤 자르기) · 84_rec_list(녹음 목록)
// NODE_PATH=… node tools/manual/mancap16.cjs      샘플: FRONTIER 대금 파트보 52f7f3f4 · 소리: 앱이 만든 연주(가짜 마이크) · 글꼴: mancap14와 같음 · ffmpeg
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync: X } = require('child_process');
const SM = __SWR + '/samples/', t = '/tmp/pick-52f7f3f4.pdf', O = path.resolve(__dirname, 'img') + '/', FONTS = __SWR + '/work/fonts/node_modules/', W = '/tmp/mancap16.wav';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith('52f7f3f4')), t);
async function open(b, o) {
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true, permissions: ['microphone'], locale: 'ko-KR' }), p = await ctx.newPage(); p.on('dialog', d => d.accept()); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.route(/^https:\/\/(?!cdn\.jsdelivr|fonts\.)/, r => r.abort());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/**', r => { const fp = FONTS + 'pretendard/dist/web/variable/' + r.request().url().split('/variable/')[1].replace('.min.css', '.css'); return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.abort(); });
  await p.addInitScript(o => { window.__pfNoFs = 1; window.__recMs = 1000; for (const k of ['hapju-tips-test', 'hapju-tips-edit']) localStorage.setItem(k, '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); }, o);
  await p.goto('file://' + path.resolve(process.env.HTML || path.join(__dirname, '../../dist/index.html'))); await p.waitForFunction(() => window.__appReady === 'ok'); await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 }); await p.waitForTimeout(600); return p;
}
(async () => {
  let b = await chromium.launch(), p = await open(b, { v: 2, src: 'hand' }); const B = await p.evaluate(() => window.__pf.build()); await b.close(); fs.writeFileSync('/tmp/mancap16-all.wav', Buffer.from(B.b64, 'base64')); const at = n => B.barTimes.find(x => x.number === n).abs;
  X('ffmpeg', ['-v', 'error', '-y', '-ss', String(at(13)), '-t', '13', '-i', '/tmp/mancap16-all.wav', '-af', 'adelay=3000:all=1,apad=pad_dur=5', '-ac', '1', '-ar', '48000', W]);   // 3초 쉬고 13초 연주, 5초 쉼 — 되풀이
  b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + W] }); p = await open(b, { v: 2, src: 'mic' });
  await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.mst === 'tap', null, { timeout: 60000 }); await p.evaluate(() => { window.__pf.from(window.__st.bars.findIndex(b => b.number === 13)); window.__pf.goNow(); }); await p.click('#pfRec');
  await p.waitForTimeout(5000); await p.click('#pfPlay'); await p.waitForTimeout(4200); await p.screenshot({ path: O + '82_rec_pause.png' }); await p.waitForTimeout(31000); await p.click('#pfRecEnd'); await p.waitForFunction(() => !document.getElementById('pfRecDone').hidden);
  // 그림에 쓸 이름·날짜·연주한 곳(실제 녹음은 40초)
  await p.evaluate(async () => { const r = indexedDB.open('hapju-rec'); await new Promise(z => { r.onsuccess = z; }); const t = r.result.transaction('r', 'readwrite'), s = t.objectStore('r'), q = s.getAll(); q.onsuccess = () => { const m = q.result[0]; m.name = 'FRONTIER_대금_0101_1930'; m.takes = [{ a: 1.5, b: 13, l: 'B → 20' }, { a: 22, b: 35, l: 'B → 20' }]; s.put(m); }; await new Promise(z => { t.oncomplete = z; }); r.result.close(); window.__rec.REC.file = null; });
  await p.evaluate(async () => { const m = (await window.__rec.all())[0]; window.__rec.open('trim', m.id); }); await p.waitForSelector('.rc-chips button'); await p.click('.rc-chips button >> nth=1'); await p.waitForTimeout(400); await p.screenshot({ path: O + '83_rec_trim.png' });
  await p.click('.rc-f .pf-pri'); await p.waitForFunction(() => { const b = document.querySelector('.rc-big'); return b && !b.disabled; }); const [d] = await Promise.all([p.waitForEvent('download'), p.click('.rc-big')]); await d.delete(); await p.waitForFunction(() => document.querySelectorAll('.rc-row').length === 2); await p.waitForTimeout(3000); await p.screenshot({ path: O + '84_rec_list.png' });
  await b.close(); console.log('찍음 82~84');
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
