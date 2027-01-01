// 253번 속도 측정: NODE_PATH=… node test/pwperf.cjs <접두어> [pc|phone] [load|loadscroll|edit|scroll|drag|pal|hover|all]
// 환경변수: ALL=1(모든 줄 켜기), PARENT=함수(부른 쪽별 시간 — DEPTH=n이면 앱 함수 n단계까지), CPU=4(CPU 4배 느리게 — 휴대폰 흉내), NOPRE=1(소리 미리 만들기 끄기), INCL=1(포함 시간), TOP=n(위 n개), SETTLE=ms(끌기 전 기다림)
// 결과: 단계마다 걸린 시간, 화면 멈춤(long task) 수·합·최대, CPU 프로파일 위 함수들
// 앱은 http://sw.test/ 가짜 주소로(Playwright가 저장소 파일을 돌려줌) — file://와 달리 Verovio 일꾼(Web Worker)을 씀
const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
const { chromium, devices } = require('playwright'); const fs = require('fs');
const pre = process.argv[2] || '9203ad49', phone = process.argv[3] === 'phone', what = process.argv[4] || 'load';
const SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/';
const APP = process.env.APP || 'index.html', REPO = process.env.REPO || require('path').resolve(__dirname, '..');
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('http://sw.test/**', r => { const f = REPO + new globalThis.URL(r.request().url()).pathname; const ct = /\.html$/.test(f) ? 'text/html' : /\.m?js$/.test(f) ? 'text/javascript' : /\.json$/.test(f) ? 'application/json' : 'application/octet-stream'; if (fs.existsSync(f)) r.fulfill({ path: f, contentType: ct }); else r.fulfill({ status: 404, body: '' }); });
  if (process.env.NOPRE) await p.addInitScript(() => { window.__noPre = 1; });
  await p.addInitScript(() => { window.__lt = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) {} });
  const cdp = await ctx.newCDPSession(p);
  if (process.env.CPU) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('http://sw.test/' + APP); await p.waitForTimeout(1500);
  const prof = async (fn, label) => {
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
    const lt0 = await p.evaluate(() => window.__lt.length), T0 = Date.now();
    const extra = await fn();
    const ms = Date.now() - T0; const { profile } = await cdp.send('Profiler.stop');
    const lt = await p.evaluate(n => window.__lt.slice(n), lt0);
    const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n]));
    profile.samples.forEach((id, i) => { const n = byId.get(id), k = n.callFrame.functionName + ' ' + (n.callFrame.url.split('/').pop() || '') + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + (profile.timeDeltas[i] || 0) / 1000); });
    if (process.env.INCL) {   // 포함 시간: 표본마다 부모 줄을 따라 올라가며 더함
      const par = new Map(); for (const n of profile.nodes) for (const c of n.children || []) par.set(c, n.id);
      self.clear();
      profile.samples.forEach((id, i) => { const seen = new Set(); for (let q = id; q != null; q = par.get(q)) { const n = byId.get(q), k = n.callFrame.functionName + ' ' + (n.callFrame.url.split('/').pop() || '') + ':' + n.callFrame.lineNumber; if (seen.has(k)) continue; seen.add(k); self.set(k, (self.get(k) || 0) + (profile.timeDeltas[i] || 0) / 1000); } });
      for (const k of [...self.keys()]) if (!/index\.html/.test(k)) self.delete(k);
    }
    if (process.env.PARENT) {   // PARENT=함수이름: 그 함수 시간을 부른 쪽(바로 위 앱 함수)별로
      const par = new Map(); for (const n of profile.nodes) for (const c of n.children || []) par.set(c, n.id);
      const by = new Map(); profile.samples.forEach((id, i) => { const n = byId.get(id); if (n.callFrame.functionName !== process.env.PARENT) return; let q = par.get(id), k = '?', ks = []; while (q != null) { const m = byId.get(q); if (/index\.html/.test(m.callFrame.url)) { ks.push(m.callFrame.functionName + ':' + m.callFrame.lineNumber); if (ks.length >= +(process.env.DEPTH || 1)) break; } q = par.get(q); } if (ks.length) k = ks.join(' < '); by.set(k, (by.get(k) || 0) + (profile.timeDeltas[i] || 0) / 1000); });
      console.log('  부른 쪽', [...by].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, v]) => k + ' ' + v.toFixed(0)).join(' · '));
    }
    const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, +(process.env.TOP || 18));
    console.log(`== ${label}: ${ms} ms${extra ? ' ' + extra : ''}, long tasks ${lt.length} (합 ${lt.reduce((a, x) => a + x[1], 0)} ms, 최대 ${Math.max(0, ...lt.map(x => x[1]))} ms)`);
    for (const [k, v] of top) console.log('   ', v.toFixed(0).padStart(6), k);
  };
  await prof(async () => {
    const T0 = Date.now();
    await p.setInputFiles('#pdfInput', t);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 300000 });
    const a = Date.now() - T0;
    if (what !== 'loadscroll') await p.waitForTimeout(3000);
    return `(읽었습니다까지 ${a} ms)`;
  }, '불러오기(PDF 열기 + 3초)');
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); const g = document.getElementById('ghOffer'); if (g) g.remove(); });
  if (what === 'loadscroll') {
    const box = await p.evaluate(() => { const r = document.getElementById('scoreView').getBoundingClientRect(); return [r.left + r.width / 2, r.top + Math.min(r.height / 2, 400)]; });
    await p.mouse.move(box[0], box[1]);
    await prof(async () => { for (let i = 0; i < 60; i++) { await p.mouse.wheel(0, i < 30 ? 250 : -250); await p.waitForTimeout(100); } }, '불러온 뒤 바로 스크롤 6초');
  }
  if (process.env.ALL) { await p.evaluate(() => document.getElementById('allOn').click()); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 300000 }); await p.waitForTimeout(3000); }   // ALL=1: 모든 줄 켜고 재기
  if (what === 'load' || what === 'loadscroll') { console.log('errors', errs.slice(0, 3)); await b.close(); return; }
  if (phone) await p.click('#viewRec');
  await prof(async () => {
    await p.click('#svEdit');
    await p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars; }, null, { timeout: 300000 });
    await p.waitForTimeout(1500);
  }, '편집 켜기 → 인식 악보 다 그림');
  await p.evaluate(() => { const x = document.getElementById('edTips'); if (x) x.hidden = true; });
  if (what === 'scroll' || what === 'all') {
    const box = await p.evaluate(() => { const r = document.getElementById('scoreView').getBoundingClientRect(); return [r.left + r.width / 2, r.top + Math.min(r.height / 2, 400)]; });
    await p.mouse.move(box[0], box[1]);
    await prof(async () => { for (let i = 0; i < 40; i++) { await p.mouse.wheel(0, 300); await p.waitForTimeout(50); } for (let i = 0; i < 40; i++) { await p.mouse.wheel(0, -300); await p.waitForTimeout(50); } }, '편집 중 스크롤(80번)');
  }
  if (what === 'drag' || what === 'all') {
    await p.evaluate(id => window.__ed.select(id), 'n0_0_114_R0'); await p.waitForTimeout(800);
    await p.evaluate(() => { const e = document.querySelector('#recWrap g.note.ed-sel'); e.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(+(process.env.SETTLE || 800));
    const h2 = await p.evaluate(() => { const e = document.querySelector('#recWrap g.note.ed-sel'); const r = (e.querySelector('.notehead') || e).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await prof(async () => { await p.mouse.move(h2[0], h2[1]); await p.mouse.down(); for (let i = 1; i <= 30; i++) { await p.mouse.move(h2[0], h2[1] - i); await p.waitForTimeout(16); } }, '음 머리 끌기(30px, 놓기 전)');
    await prof(async () => { await p.mouse.up(); await p.waitForTimeout(2500); }, '놓은 뒤(음 고치기 반영)');
  }
  if (what === 'hover' || what === 'all') {   // 288번: 편집 중 음 머리 위를 차례로 지나감(손 모양·올린 음 파랑)
    await p.evaluate(() => { const n = document.querySelector('#recWrap g.note[data-id^="n0_0_114_"]'); n.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(+(process.env.SETTLE || 800));
    const hs = await p.evaluate(() => [...document.querySelectorAll('#recWrap g.note[data-id^="n"] .notehead')].map(n => n.getBoundingClientRect()).filter(r => r.width && r.top > 80 && r.bottom < innerHeight - 200).slice(0, 30).map(r => [r.left + r.width / 2, r.top + r.height / 2]));
    await prof(async () => { for (const [x, y] of hs) { await p.mouse.move(x, y, { steps: 3 }); await p.waitForTimeout(90); } return `(음 ${hs.length}개)`; }, '음 머리 위 지나가기');
  }
  if (what === 'pal' || what === 'all') {   // 287번: 음표판 길이 단추를 악보로 끌어 넣기
    await p.evaluate(() => { const n = document.querySelector('#recWrap g.note[data-id^="n0_0_114_"]'); n.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(+(process.env.SETTLE || 800));
    const bt = await p.evaluate(() => { const b = document.querySelector('#edPal button[title^="8분음표"]'); b.scrollIntoView({ inline: 'center' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tg = await p.evaluate(() => { const r = document.querySelector('#recWrap g.note[data-id^="n0_0_114_"]').getBoundingClientRect(); return [r.left + 40, r.top + r.height / 2]; });
    await prof(async () => { await p.mouse.move(bt[0], bt[1]); await p.mouse.down(); for (let i = 1; i <= 30; i++) { await p.mouse.move(bt[0] + (tg[0] - bt[0]) * i / 30, bt[1] + (tg[1] - bt[1]) * i / 30); await p.waitForTimeout(16); } }, '음표판 끌기(30번 움직임, 놓기 전)');
    await prof(async () => { await p.mouse.up(); await p.waitForTimeout(2500); }, '음표판 놓은 뒤');
  }
  console.log('errors', errs.slice(0, 3));
  await b.close();
})();
