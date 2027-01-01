const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 358번 시험(기능 ⑥): 이번 연주회 곡 목록 — 저장소 settings/_concert.json(가짜)을 받아 첫 화면에 제목·날짜(D-n)·메모·곡,
// 연 악보는 '지금 연 악보', 새 탭에서는 이 기기에서 연 곡만 [열기]로 바로, 인터넷이 없으면 이 기기에 둔 목록, 관리자(토큰)는 [📋 연주회 곡 목록]으로 올림(PUT 내용 확인)
// 배포본(index.html)을 commst.github.io 주소로 띄움. NODE_PATH=/opt/npm-tools/node_modules node test/pwconcert.cjs
const { chromium } = require('playwright'); const fs = require('fs');
const SM = process.env.SAMPLES || __SWR + '/samples/'; const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const A = pick('9203ad49');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const d10 = new Date(Date.now() + 10 * 864e5), ymd = `${d10.getFullYear()}-${String(d10.getMonth() + 1).padStart(2, '0')}-${String(d10.getDate()).padStart(2, '0')}`;
const FIX = { format: 'hapju-concert', v: 1, saved: '2026-12-24T00:00:00Z', title: '2027 정기연주회', date: ymd, note: '1월 15일 전체 연습', songs: [{ title: 'FRONTIER', file: 'pick-9203ad49.pdf', note: 'D부터 템포 주의' }, { title: '아름다운나라', file: '아름다운나라-Full Score.pdf', note: '' }] };
const RAW = 'https://raw.githubusercontent.com/commst/scoreworks/main/settings/_concert.json', API = 'https://api.github.com/repos/commst/scoreworks/contents/settings/_concert.json';
const CORS = { 'access-control-allow-origin': '*' };
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
  const errs = [], puts = []; let raw = 'ok';
  const newPage = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(u => u.href.startsWith(RAW), r => raw === 'ok' ? r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(FIX) }) : r.abort());
    await p.route(u => u.href.startsWith(API), r => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT' } }); if (q.method() === 'PUT') { puts.push(JSON.parse(q.postData())); return r.fulfill({ status: 201, contentType: 'application/json', headers: CORS, body: '{}' }); } return r.fulfill({ status: 404, headers: CORS, body: '{}' }); });
    await p.route(u => u.protocol === 'https:' && !/^(cdn\.jsdelivr\.net|commst\.github\.io)$/.test(u.hostname) && !u.href.startsWith(RAW) && !u.href.startsWith(API), r => r.abort());
    await p.route('https://commst.github.io/scoreworks/**', r => { const f = r.request().url().split('/scoreworks/')[1].split('?')[0] || 'index.html'; const fp = __SWR + '/scoreplay/' + f; return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
    await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok'); await p.waitForTimeout(800); return p; };
  const C = p => p.evaluate(() => window.__concert());
  const p = await newPage(); let c = await C(p);
  ok(c.shown && c.items.length === 2 && c.items.every(x => !x.go && !x.now), '첫 화면: 연주회 곡 2개(연 적 없으면 [열기] 없음) ' + JSON.stringify(c.items));
  const head = await p.evaluate(() => [document.getElementById('ccTitle').textContent, document.getElementById('ccDate').textContent, document.getElementById('ccNote').textContent, document.querySelector('#ccList .cc-m').textContent]);
  ok(head[0] === '2027 정기연주회' && /D-10/.test(head[1]) && head[2] === '1월 15일 전체 연습' && head[3] === 'D부터 템포 주의', '제목·날짜 D-10·전체 메모·곡 메모 ' + JSON.stringify(head));
  ok(!(await p.isVisible('#ccEdit')), '단원(토큰 없음): [✎ 고치기] 없음');
  await p.setInputFiles('#pdfInput', A);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome'), null, { timeout: 150000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.click('#filesBtn'); await p.waitForTimeout(800); c = await C(p);
  ok(c.items[0].now && !c.items[1].go, '[악보 파일] 창: 연 곡은 "지금 연 악보" ' + JSON.stringify(c.items));
  // 새 탭: 한 번 연 곡은 [열기]
  const q = await newPage(); await q.waitForTimeout(800); c = await C(q);
  ok(c.items[0].go && !c.items[1].go, '새 탭: 이 기기에서 연 곡만 [열기] ' + JSON.stringify(c.items));
  await q.click('#ccList .cc-go'); await q.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome'), null, { timeout: 150000 });
  ok((await q.textContent('#fileName')).includes('pick-9203ad49'), '[열기] → 그 악보가 열림');
  // 인터넷 없음: 이 기기에 둔 목록
  raw = 'off'; const r2 = await newPage(); c = await C(r2);
  ok(c.shown && c.items.length === 2, '인터넷 없이도 이 기기에 둔 목록이 보임');
  // 관리자: 토큰 → [📋 연주회 곡 목록] → 곡 추가 → 올리기
  raw = 'ok'; await r2.evaluate(() => localStorage.setItem('hapju-gh-token', 'test-token'));
  const ad = await newPage(); await ad.waitForTimeout(600);
  ok(await ad.evaluate(() => !document.getElementById('ccOpen').hidden), '관리자 기기: [저장] 칸 [📋 연주회 곡 목록]');
  await ad.evaluate(() => document.getElementById('ccOpen').click()); await ad.waitForSelector('.cc-dlg');
  await ad.fill('.cc-dlg .cc-f2 input[type=text]', '봄 연주회');
  await ad.click('.cc-dlg .cc-add button:nth-child(2)'); await ad.click('.cc-dlg .cc-add button:nth-child(2)');
  const ins = await ad.$$('.cc-dlg .cc-row input');
  await ins[0].fill('남도아리랑'); await ins[1].fill('남도아리랑_총보.pdf'); await ins[2].fill('셋째 장 rit.');
  await ins[3].fill('신아리랑');
  await ad.click('.cc-dlg .cc-row:nth-child(2) .cc-btns button:nth-child(1)');   // 둘째 곡을 위로
  await ad.click('.cc-dlg .hist-foot .btn.primary'); await ad.waitForFunction(() => /올렸습니다/.test(document.querySelector('.cc-dlg .cc-state').textContent), null, { timeout: 10000 }).catch(() => {});
  const put = puts[puts.length - 1], S = put ? JSON.parse(Buffer.from(put.content, 'base64').toString('utf8')) : {};
  ok(S.format === 'hapju-concert' && S.title === '봄 연주회' && S.songs && S.songs.length === 2 && S.songs[0].title === '신아리랑' && S.songs[1].note === '셋째 장 rit.' && put.branch === 'main', '관리자: 올린 내용(제목·순서·메모) ' + JSON.stringify(S).slice(0, 200) + ' ' + await ad.evaluate(() => document.querySelector('.cc-dlg .cc-state').textContent));
  await ad.keyboard.press('Escape'); await ad.waitForTimeout(300); c = await C(ad);
  ok(c.shown && c.items[0].t === '신아리랑', '올리면 이 기기 첫 화면도 바로 바뀜');
  ok(!errs.length, '페이지 오류 0 ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? 'FAILS ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
