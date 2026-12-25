const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 306번: 파트보 여러 개 — 원본 악보는 파트보 하나만(고른 것, 없으면 맨 위 파트보), 보기 옆에 '원본: OO 파트보', 고르기는 동그라미(하나만),
// 인식 악보는 예전처럼 여럿, 인식에서 여럿 고른 뒤 원본으로 오면 첫 악기, 재생 노란 칸이 고른 파트보 PDF에
// NODE_PATH=/opt/npm-tools/node_modules node test/pwcompsrc.cjs [index.html]
const { chromium } = require('playwright'); const fs = require('fs');
const html = require('path').resolve(process.argv[2] || 'dist/index.html'), SM = process.env.SAMPLES || __SWR + '/samples/';
const VRV = process.env.VRV || __SWR + '/work/vrv/node_modules/verovio/dist/';
const GY = (b, tail) => b === '가야금' + tail || b === '가야금 (윗줄)' + tail;   // 두 오선 가야금 파트보는 333번부터 '가야금 (윗줄)'
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const files = ['d05f62e5', 'cea72ef3', '73cd1274', 'f7251c34', 'e6c23822'].map(pick);   // 방황 가야금·거문고·해금·대금·타악
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 860 } });
 const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
 await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
 await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
 await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
 await p.goto('file://' + html); await p.waitForFunction(() => window.__appReady === 'ok');
 await p.setInputFiles('#partsInput', files);
 await p.waitForFunction(() => (window.__st.parts || []).length === 5, null, { timeout: 180000 }); await p.waitForTimeout(2500);
 const st = async () => { await p.waitForTimeout(2000); return p.evaluate(() => ({ btn: document.getElementById('svPartBtn').textContent.replace(' ▾', ''), cs: document.getElementById('svCompSrc').hidden ? null : document.getElementById('svCompSrc').textContent, pages: document.querySelectorAll('#svWrap .sv-page').length, label: (document.querySelector('#svWrap .sv-page') || {}).dataset })); };
 const open = async () => { if (await p.isHidden('#svPartPop')) await p.click('#svPartBtn'); await p.waitForTimeout(300); };
 const choose = async n => { await open(); await p.locator('#svPartPop label', { hasText: n }).first().locator('input').check(); await p.waitForTimeout(300); };
 const close = () => p.mouse.click(5, 800);
 const view = async t => { await p.locator('button', { hasText: t }).first().click(); };
 let s = await st();
 ok(s.btn === '총보 전체' && /^원본: .+ 파트보$/.test(s.cs || '') && s.pages > 0, '총보 전체: 맨 위 파트보 하나와 이름 ' + JSON.stringify(s));
 const first = s.cs;
 await open();
 ok(await p.evaluate(() => [...document.querySelectorAll('#svPartPop input')].every(x => x.type === 'radio')) && /하나씩/.test(await p.textContent('#svPartPop')), '원본: 고르기는 동그라미(하나만)와 안내');
 await choose('해금'); await choose('가야금'); await close();
 s = await st();
 ok(GY(s.btn, '만') && s.cs === '원본: 가야금 파트보' && s.pages === 6, '둘째로 고르면 앞의 것은 풀리고 가야금 파트보 6쪽 ' + JSON.stringify(s));
 await view('인식 악보'); await p.waitForTimeout(1500);
 await open();
 ok(await p.evaluate(() => [...document.querySelectorAll('#svPartPop input')].every(x => x.type === 'checkbox')), '인식 악보: 예전처럼 여럿(네모)');
 await choose('해금'); await close(); s = await st();
 ok(GY(s.btn, '·해금') && s.cs === null, '인식 악보에서 둘 + 원본 이름 숨김 ' + JSON.stringify(s));
 await view('원본 악보'); s = await st();
 ok(GY(s.btn, '만') && s.cs === '원본: 가야금 파트보', '원본으로 오면 첫 악기만 ' + JSON.stringify(s));
 await view('나란히'); s = await st();
 ok(s.cs === '원본: 가야금 파트보' && s.pages === 6, '나란히 보기도 같은 파트보 ' + JSON.stringify(s));
 await view('원본 악보'); await open(); await p.click('#svPartPop .pp-all'); await close(); s = await st();
 ok(s.btn === '총보 전체' && s.cs === first, '총보 전체로 돌아오면 처음 파트보 ' + JSON.stringify(s));
 await choose('해금'); await close(); await st();
 await p.evaluate(() => { const i = [...document.querySelectorAll('input')].find(x => x.placeholder === '?'); if (i) { i.value = '120'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } });
 await p.waitForTimeout(500); await p.click('#playBtn'); await p.waitForTimeout(12000);
 const hl = await p.evaluate(() => !!document.querySelector('#svWrap .sv-page .sv-hl') && document.getElementById('svCompSrc').textContent);
 await p.click('#playBtn');
 ok(hl === '원본: 해금 파트보', '재생: 노란 칸이 해금 파트보 쪽에 ' + hl);
 ok(errs.length === 0, '페이지 오류 0 ' + errs.slice(0, 2).join(' | '));
 await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL OK'); })();
