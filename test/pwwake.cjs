const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 353번 시험(기능 ①): 화면 꺼짐 막기(Screen Wake Lock — 가짜로 바꿔 끼워 잡고 놓는 것을 셈)·잠금 화면 단추(Media Session — 등록한 단추 함수를 불러 봄)
// NODE_PATH=/opt/npm-tools/node_modules node test/pwwake.cjs [index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = 'file://' + path.resolve(process.argv[2] || __dirname + '/../dist/index.html'), SM = __SWR + '/samples/', pre = process.env.PRE || '9203ad49', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch();
  for (const [name, o] of [['desktop', { viewport: { width: 1280, height: 800 } }], ['phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
    const ctx = await b.newContext(o);
    await ctx.addInitScript(() => {
      window.__wl = { req: 0, rel: 0 };
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wl.req++; const s = new EventTarget(); s.release = async () => { window.__wl.rel++; s.dispatchEvent(new Event('release')); }; return s; } } });
      window.__msH = {}; try { const ms = navigator.mediaSession, f = ms.setActionHandler.bind(ms); ms.setActionHandler = (k, h) => { window.__msH[k] = h; try { f(k, h); } catch (e) {} }; } catch (e) {}
    });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
    await p.goto(HTML); await p.waitForFunction(() => window.__appReady === 'ok');
    const W = () => p.evaluate(() => window.__wake());
    const w0 = await W();
    ok(name + ' 처음 값: ' + (name === 'phone' ? '악보 보는 동안' : '재생 중만'), w0.mode === (name === 'phone' ? 'score' : 'play') && !w0.held, JSON.stringify(w0));
    ok(name + ' 잠금 화면 단추 등록(재생·일시정지·정지·앞뒤 마디)', await p.evaluate(() => ['play', 'pause', 'stop', 'previoustrack', 'nexttrack'].every(k => typeof window.__msH[k] === 'function')));
    await p.setInputFiles('#pdfInput', t);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 150000 }); await p.waitForTimeout(800);
    await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
    const w1 = await W();
    ok(name + ' 악보를 열면 ' + (name === 'phone' ? '화면 켜 둠' : '아직 놓아 둠(재생 중만)'), w1.held === (name === 'phone'), JSON.stringify(w1));
    // 재생 → 잡음, 잠금 화면 정보
    await p.evaluate(() => document.getElementById('playBtn').click());
    await p.waitForFunction(() => window.__st.playing, null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
    const w2 = await W(), ms = await p.evaluate(() => ({ t: navigator.mediaSession.metadata && navigator.mediaSession.metadata.title, s: navigator.mediaSession.playbackState, song: document.getElementById('tbSongName').textContent.trim() }));
    ok(name + ' 재생 중: 화면 켜 둠', w2.held, JSON.stringify(w2));
    ok(name + ' 잠금 화면에 곡 이름·재생 중', ms.t && ms.t === ms.song && ms.s === 'playing', JSON.stringify(ms));
    // 잠금 화면 단추
    const bar = () => p.evaluate(() => { const m = /(\d+)\s*마디/.exec(document.getElementById('nowText').textContent); return m ? +m[1] : null; });
    await p.evaluate(() => window.__msH.pause()); await p.waitForTimeout(300);
    ok(name + ' [일시정지] 단추 → 멈춤, 상태 paused', await p.evaluate(() => !window.__st.playing && navigator.mediaSession.playbackState === 'paused'));
    const w3 = await W();
    ok(name + ' 멈추면 ' + (name === 'phone' ? '그대로 켜 둠(악보 보는 동안)' : '놓음'), w3.held === (name === 'phone'), JSON.stringify(w3));
    await p.evaluate(() => window.__msH.play()); await p.waitForFunction(() => window.__st.playing, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(800);
    ok(name + ' [재생] 단추 → 이어서 재생', await p.evaluate(() => window.__st.playing));
    await p.waitForFunction(() => /\d+\s*마디/.test(document.getElementById('nowText').textContent), null, { timeout: 15000 }).catch(() => {});
    const n0 = await bar(); await p.evaluate(() => window.__msH.nexttrack()); await p.waitForTimeout(1200); const n1 = await bar();
    ok(name + ' [다음] 단추 → 마디 앞으로', n0 != null && n1 != null && n1 > n0, n0 + ' → ' + n1);
    await p.evaluate(() => window.__msH.stop()); await p.waitForTimeout(300);
    ok(name + ' [정지] 단추 → 정지', await p.evaluate(() => !window.__st.playing && navigator.mediaSession.playbackState === 'none'));
    // 설정 바꾸기: 끔 → 놓음(재생 중에도), 기억
    await p.evaluate(() => { const s = document.getElementById('wakeMode'); s.value = 'score'; s.dispatchEvent(new Event('change')); }); await p.waitForTimeout(200);
    ok(name + " '악보 보는 동안' → 켜 둠", (await W()).held);
    await p.evaluate(() => { const s = document.getElementById('wakeMode'); s.value = 'off'; s.dispatchEvent(new Event('change')); }); await p.waitForTimeout(200);
    await p.evaluate(() => document.getElementById('playBtn').click()); await p.waitForFunction(() => window.__st.playing, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(500);
    const w4 = await W();
    ok(name + " '끔' → 재생 중에도 놓음·기억", !w4.held && await p.evaluate(() => localStorage.getItem('hapju-wake') === 'off'), JSON.stringify(w4));
    await p.evaluate(() => { if (window.__st.playing) document.getElementById('playBtn').click(); });
    ok(name + ' 잡은 만큼 놓음', await p.evaluate(() => window.__wl.req >= 1 && window.__wl.req === window.__wl.rel), await p.evaluate(() => JSON.stringify(window.__wl)));
    ok(name + ' 페이지 오류 0', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
