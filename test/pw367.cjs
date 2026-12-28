const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 367번 시험(12-25 재점검 — [사용법] 창): 쓰는 순서 차례(올리기 → 듣기 → 구간 연습 → 편집 → 저장 → 휴대폰·그 밖), 차례 단추로 그 묶음으로 가기,
// 새 항목 '구간 반복 · 구간 고르기'·'음 고치기 (편집)', 항목마다 사용설명서 쪽 링크(manual.pdf#page=n, 1~쪽 수), 휴대폰에서 옆으로 넘치지 않음
// NODE_PATH=/opt/npm-tools/node_modules node test/pw367.cjs [index.html]
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = 'file://' + path.resolve(process.argv[2] || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
const dev = n => { const d = Object.assign({}, devices[n]); delete d.defaultBrowserType; return d; };
let pages = 66; try { const m = /\/Count (\d+)/.exec(fs.readFileSync(__dirname + '/../manual.pdf', 'latin1')); if (m) pages = +m[1]; } catch (e) {}
(async () => {
  if (!/\/Count/.test(fs.readFileSync(__dirname + '/../manual.pdf', 'latin1'))) try {   // 400번: shrinkpdf(pikepdf)로 줄인 PDF는 /Count가 압축돼 안 보임 → pdf.js로 쪽 수
    const pdfjs = await import(__SWR + '/web/node_modules/pdfjs-dist/legacy/build/pdf.mjs');
    pages = (await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(__dirname + '/../manual.pdf')), verbosity: 0 }).promise).numPages;
  } catch (e) { console.log('쪽 수를 읽지 못함', e.message); }
  const b = await chromium.launch();
  for (const [nm, opt] of [['PC', { viewport: { width: 1280, height: 800 } }], ['휴대폰', dev('iPhone 13')]]) {
    const ctx = await b.newContext(opt), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
    await p.goto(HTML); await p.waitForTimeout(600);
    await p.click('#helpBtn'); await p.waitForTimeout(300);
    const st = await p.evaluate(() => {
      const H = document.getElementById('fullHelp'), go = [...H.querySelectorAll('.hp-go')], hs = [...H.querySelectorAll('.hp-h')];
      const dts = [...H.querySelectorAll('dt')].map(d => d.textContent.trim()), links = [...H.querySelectorAll('dt .mpg')].map(a => a.getAttribute('href'));
      const v = document.getElementById('helpView'), inner = v.querySelector('.hv-inner');
      return { go: go.map(x => x.textContent), hs: hs.map(x => x.textContent), dts, links, rows: new Set(go.map(x => Math.round(x.getBoundingClientRect().top))).size,
        over: inner.scrollWidth > inner.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1, open: H.open };
    });
    ok(nm + ': 사용법 창이 열림', st.open);
    ok(nm + ': 차례 6개 — 쓰는 순서', st.go.join(',') === '① 올리기,② 듣기,③ 구간 연습,④ 편집,⑤ 저장,⑥ 휴대폰·그 밖' && st.hs.length === 6, st.go.join(','));
    ok(nm + ': 차례가 두 줄 안', st.rows <= 2, 'rows ' + st.rows);
    ok(nm + ': 첫 묶음은 악보 올리기부터', st.dts[0].startsWith('악보 올리기'), st.dts[0]);
    ok(nm + ': 새 항목 구간 고르기·음 고치기', st.dts.some(t => t.startsWith('구간 반복 · 구간 고르기')) && st.dts.some(t => t.startsWith('음 고치기 (편집)')), '');
    ok(nm + ': 항목 25개', st.dts.length === 25, st.dts.length);   // 367번 21개 + 그 뒤 더한 항목(연주모드·악보 보관함·화면 색 테마 등)
    ok(nm + ': 설명서 쪽 링크 ' + st.links.length + '개 — 모두 manual.pdf#page=1~' + pages, st.links.length >= 15 && st.links.every(h => { const m = /manual\.pdf#page=(\d+)$/.exec(h); return m && +m[1] >= 1 && +m[1] <= pages; }), st.links.join(' '));
    ok(nm + ': 옆으로 넘치지 않음', !st.over);
    await p.click('.hp-go[data-hp="hp-edit"]'); await p.waitForFunction(() => { const h = document.getElementById('hp-edit'), t = h.getBoundingClientRect().top; const ok = Math.abs(t - (window.__t367 ?? 1e9)) < 1; window.__t367 = t; return ok; }, null, { polling: 150, timeout: 5000 }).catch(() => {});   // 부드럽게 굴러가는 것이 멈출 때까지
    const y = await p.evaluate(() => { const v = document.getElementById('helpView'), h = document.getElementById('hp-edit'); return { top: Math.round(h.getBoundingClientRect().top), st: Math.round(v.scrollTop) }; });
    ok(nm + ': [④ 편집]을 누르면 그 묶음이 창 위로', y.st > 100 && y.top >= 0 && y.top < 80, JSON.stringify(y));
    await p.screenshot({ path: '/tmp/pw367-' + (nm === 'PC' ? 'pc' : 'phone') + '.png' });
    ok(nm + ' 페이지 오류 0', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  await b.close(); console.log(fail ? 'FAILS ' + fail : 'ALL OK'); process.exitCode = fail ? 1 : 0;
})();
