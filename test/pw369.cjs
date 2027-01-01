const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 369번 시험(12-25 재점검 — 연주회 [다음 곡 ▶]): 지금 연 곡이 연주회 목록에 있고 다음 곡이 있으면 위 막대에 [다음 곡 ▶],
// 연 적 없는 다음 곡이면 [악보 파일] 창 + 안내, 연 적 있으면 바로 열림, 마지막 곡이면 없음, 목록에 '다음 곡' 표, 휴대폰은 '다음 ▶'
// 배포본(index.html)을 commst.github.io 주소로 띄움. NODE_PATH=/opt/npm-tools/node_modules node test/pw369.cjs
const { chromium, devices } = require('playwright'); const fs = require('fs');
const SM = process.env.SAMPLES || __SWR + '/samples/'; const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const A = pick('9203ad49'), B = pick('1aeefe07');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const FIX = { format: 'hapju-concert', v: 1, saved: '2026-12-25T00:00:00Z', title: '2027 정기연주회', date: '', note: '', songs: [{ title: 'FRONTIER', file: 'pick-9203ad49.pdf', note: '' }, { title: '아름다운나라', file: 'pick-1aeefe07.pdf', note: '' }] };
const RAW = 'https://raw.githubusercontent.com/commst/scoreworks/main/settings/_concert.json', CORS = { 'access-control-allow-origin': '*' };
const dev = n => { const d = Object.assign({}, devices[n]); delete d.defaultBrowserType; return d; };
(async () => { const b = await chromium.launch();
  for (const [nm, opt] of [['PC', { viewport: { width: 1280, height: 860 } }], ['휴대폰', dev('iPhone 13')]]) {
    const ctx = await b.newContext(opt), errs = [];
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(u => u.href.startsWith(RAW), r => r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(FIX) }));
    await p.route(u => u.protocol === 'https:' && !/^(cdn\.jsdelivr\.net|commst\.github\.io)$/.test(u.hostname) && !u.href.startsWith(RAW), r => r.abort());
    await p.route('https://commst.github.io/scoreworks/**', r => { const f = r.request().url().split('/scoreworks/')[1].split('?')[0] || 'index.html'; const fp = __SWR + '/scoreplay/' + f; return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
    await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok'); await p.waitForTimeout(1000);
    const C = () => p.evaluate(() => window.__concert());
    const loaded = async (f) => { await p.waitForFunction(f => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome') && document.getElementById('fileName').textContent.includes(f), f, { timeout: 150000 }); await p.waitForTimeout(1500); };
    const load = async (file, f) => { await p.setInputFiles('#pdfInput', file); await loaded(f); };
    let c = await C();
    ok(!c.nextBtn && !(await p.isVisible('#tbNext')), nm + ': 첫 화면 — [다음 곡] 없음');
    await load(A, 'pick-9203ad49'); c = await C();
    ok(c.nextBtn === '아름다운나라' && await p.isVisible('#tbNext'), nm + ': FRONTIER를 열면 위 막대 [다음 곡 ▶] — 다음 곡 아름다운나라 ' + JSON.stringify(c.nextBtn));
    const lab = await p.evaluate(() => { const b = document.getElementById('tbNext'); return [...b.children].filter(x => getComputedStyle(x).display !== 'none').map(x => x.textContent).join(''); });
    ok(lab === (nm === 'PC' ? '다음 곡 ▶' : '다음 ▶'), nm + ': 단추 글 ' + lab);
    const tb = await p.evaluate(() => { const t = document.getElementById('topbar'); return { over: t.scrollWidth > t.clientWidth + 1, h: Math.round(t.getBoundingClientRect().height), song: Math.round(document.getElementById('tbSong').getBoundingClientRect().width) }; });
    ok(!tb.over && tb.h < 70 && tb.song >= 60, nm + ': 위 막대 한 줄·넘침 없음·곡 이름 자리 남음 ' + JSON.stringify(tb));
    await p.click('#tbNext'); await p.waitForTimeout(600);
    const st = await p.evaluate(() => ({ files: document.body.classList.contains('files-open'), msg: document.getElementById('msg').textContent, next: !!document.querySelector('#ccList li.cc-next') }));
    ok(st.files && /아름다운나라/.test(st.msg) && st.next, nm + ': 연 적 없는 다음 곡 → [악보 파일] 창 + 안내 + 목록에 \'다음 곡\' 표 ' + JSON.stringify(st).slice(0, 160));
    await load(B, 'pick-1aeefe07'); c = await C();
    ok(!c.nextBtn && !(await p.isVisible('#tbNext')), nm + ': 마지막 곡(아름다운나라)에서는 [다음 곡] 없음');
    await load(A, 'pick-9203ad49'); await p.waitForTimeout(800); c = await C();
    ok(c.nextBtn === '아름다운나라', nm + ': 다시 FRONTIER → [다음 곡 ▶]');
    if (await p.isVisible('#loadView')) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    await p.click('#tbNext'); await loaded('pick-1aeefe07');
    ok((await p.textContent('#fileName')).includes('pick-1aeefe07'), nm + ': 한 번 연 다음 곡은 [다음 곡 ▶]으로 바로 열림');
    ok(!errs.length, nm + ' 페이지 오류 0 ' + errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close(); console.log(fails ? 'FAILS ' + fails : 'ALL OK'); process.exitCode = fails ? 1 : 0;
})();
