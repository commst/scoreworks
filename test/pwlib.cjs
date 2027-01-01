const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 398번 시험: GitHub 악보 보관함 — 가짜 비공개 저장소(commst/scoreworks-library, 기본 브랜치 dev)의 곡 폴더(총보 + 파트보/, 파트보만 있는 곡)를
// 관리자 기기(토큰) 첫 화면 [악보 보관함] 탭에 카드로, 이번 연주회 줄, 찾기·거르기, 곡 페이지(악기 맵 타일·저장 기록), 열기(총보 + 고른 파트보 — 파트보는 소리 끔),
// 위 막대 [‹ 보관함], 두 번째 열기는 이 기기에 둔 파일로(받지 않음), 파트보만 열기, 인터넷 없을 때 지난 목록, 저장소를 못 찾을 때 안내, 단원 기기(토큰 없음)는 탭 없음.
// 배포본(index.html)을 commst.github.io 주소로 띄움. NODE_PATH=/opt/npm-tools/node_modules node test/pwlib.cjs
const { chromium } = require('playwright'); const fs = require('fs');
const SM = process.env.SAMPLES || __SWR + '/samples/'; const sample = pre => SM + fs.readdirSync(SM).find(f => f.startsWith(pre));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const FILES = {   // 저장소 경로 → 샘플(아름다운나라: 작은 총보·파트보)
  '아름다운나라/아름다운나라_총보.pdf': sample('1aeefe07'),
  '아름다운나라/파트보/아름다운나라_대금.pdf': sample('0864d10f'),
  '아름다운나라/파트보/아름다운나라_거문고.pdf': sample('14f8edf6'),
  '아름다운나라/파트보/아름다운나라_꽹과리.pdf': sample('5a982309'),
  '연습곡/파트보/01 대금 파트보.pdf': sample('0864d10f'),
  '연습곡/파트보/02 거문고 파트보.pdf': sample('14f8edf6'),
};
const sha = p => require('crypto').createHash('sha1').update(p).digest('hex');
const IDX = { format: 'scoreworks-library', v: 1, songs: { '아름다운나라': { title: '아름다운나라', saved: new Date().toISOString(), by: '연습실 PC', edits: 5 } } };
const TREE = [{ path: 'README.md', type: 'blob', sha: 'sha-readme', size: 10 }, { path: '_보관함.json', type: 'blob', sha: 'sha-idx', size: 100 }, { path: '아름다운나라', type: 'tree', sha: 't1' }, { path: '_보관함', type: 'tree', sha: 't2' }]
  .concat(Object.keys(FILES).map(p => ({ path: p, type: 'blob', sha: sha(p), size: fs.statSync(FILES[p]).size })));
const BLOB = { 'sha-idx': Buffer.from(JSON.stringify(IDX)) }; for (const p of Object.keys(FILES)) BLOB[sha(p)] = fs.readFileSync(FILES[p]);
const CONCERT = { format: 'hapju-concert', v: 1, saved: '2026-12-24T00:00:00Z', title: '2027 정기연주회', date: '', note: '', songs: [{ title: '아름다운 나라', file: '', note: '' }] };
const CORS = { 'access-control-allow-origin': '*' };
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
  const errs = [], blobs = []; let mode = 'ok';   // ok | off(인터넷 없음) | 404(저장소 없음)
  const LIBAPI = 'https://api.github.com/repos/commst/scoreworks-library';
  const newPage = async (vp) => { const p = await ctx.newPage(); if (vp) await p.setViewportSize(vp); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(u => u.href.startsWith('https://raw.githubusercontent.com/commst/scoreworks/'), r => r.request().url().includes('_concert.json') ? r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(CONCERT) }) : r.fulfill({ status: 404, headers: CORS, body: '' }));
    await p.route(u => u.href.startsWith('https://api.github.com/repos/commst/scoreworks/'), r => r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*' } })
      : r.request().url().includes('_concert.json') ? r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ sha: 'cc1', content: Buffer.from(JSON.stringify(CONCERT)).toString('base64') }) })
      : r.fulfill({ status: 404, headers: CORS, contentType: 'application/json', body: '{}' }));   // 토큰이 있으면 연주회 목록도 API로 받음
    await p.route(u => u.href.startsWith(LIBAPI), r => {
      const q = r.request(), u = new URL(q.url()), path = decodeURIComponent(u.pathname.slice('/repos/commst/scoreworks-library'.length));
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,POST,PATCH' } });
      if (mode === 'off') return r.abort();
      if (mode === '404') return r.fulfill({ status: 404, headers: CORS, contentType: 'application/json', body: '{"message":"Not Found"}' });
      const J = o => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(o) });
      if (path === '') return J({ default_branch: 'dev', private: true, html_url: 'https://github.com/commst/scoreworks-library', permissions: { push: true } });
      if (path === '/git/trees/dev') return J({ sha: 'tree1', tree: TREE, truncated: false });
      if (path.startsWith('/git/blobs/')) { const s = path.slice(11); blobs.push(s); return BLOB[s] ? r.fulfill({ status: 200, headers: CORS, contentType: 'application/octet-stream', body: BLOB[s] }) : r.fulfill({ status: 404, headers: CORS, body: '' }); }
      if (path === '/commits') return J(u.searchParams.get('path') === '아름다운나라' ? [{ sha: 'c2', commit: { message: '음 수정 3곳 — 41마디 대금 · 연습실 PC', author: { name: 'commst', date: new Date().toISOString() } } }, { sha: 'c1', commit: { message: 'Add files via upload', author: { name: 'commst', date: '2026-12-20T01:00:00Z' } } }] : []);
      return r.fulfill({ status: 404, headers: CORS, body: '' });
    });
    await p.route(u => u.protocol === 'https:' && !/^(cdn\.jsdelivr\.net|commst\.github\.io|api\.github\.com|raw\.githubusercontent\.com)$/.test(u.hostname), r => r.abort());
    await p.route('https://commst.github.io/scoreworks/**', r => { const f = r.request().url().split('/scoreworks/')[1].split('?')[0] || 'index.html'; const fp = __SWR + '/scoreplay/' + f; return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
    await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok'); await p.waitForTimeout(900); return p; };
  const L = p => p.evaluate(() => window.__lib());
  const loaded = (p, re) => p.waitForFunction(r => /읽었습니다/.test(document.getElementById('fileInfo').textContent + document.getElementById('partsFileInfo').textContent) && !document.body.classList.contains('welcome') && new RegExp(r).test(document.getElementById('msg').textContent), re || '보관함에서', { timeout: 150000 });
  // 1. 단원 기기(토큰 없음): 탭·보관함 없음
  const m0 = await newPage(); let s = await L(m0);
  ok(!s.on && s.tab === 'files' && await m0.isHidden('#lvTabs') && await m0.isVisible('.load-view .hero'), '단원 기기: 보관함 탭 없음 · 첫 화면 그대로');
  await m0.evaluate(() => localStorage.setItem('hapju-gh-token', 'test-token')); await m0.close();
  // 2. 관리자 기기: 첫 화면 = 보관함
  const p = await newPage(); await p.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 }).catch(() => {}); s = await L(p);
  ok(s.on && s.tab === 'lib' && s.shown && await p.isVisible('#lvTabs') && await p.isHidden('.load-view .hero'), '관리자 첫 화면: [악보 보관함] 탭 · 소개 숨김');
  ok(s.songs.length === 2 && s.cards.join() === '아름다운나라,연습곡', '곡 2개(README·_로 시작하는 것 빼고), 최근 고친 순 ' + JSON.stringify(s.cards));
  const fr = s.songs.find(x => x.folder === '아름다운나라'), pr = s.songs.find(x => x.folder === '연습곡');
  ok(fr && fr.full === '아름다운나라_총보.pdf' && fr.parts.join() === '거문고|string,꽹과리|perc,대금|wind', '총보·파트보 나누기와 악기 이름·갈래 ' + JSON.stringify(fr));
  ok(pr && !pr.full && pr.parts.join() === '대금|wind,거문고|string', '파트보만 있는 곡(앞 번호·"파트보" 뺀 악기 이름) ' + JSON.stringify(pr));
  ok(s.cc.join() === '아름다운나라', '이번 연주회 줄(연주회 곡 목록 "아름다운 나라" = 폴더 아름다운나라) ' + JSON.stringify(s.cc));
  const chips = await p.$$eval('#libGrid .lib-card:first-child .lib-chip', e => e.map(x => x.textContent.trim()));
  ok(chips.some(t => /음 수정 5/.test(t)) && /연습실 PC/.test(await p.textContent('#libGrid .lib-card:first-child .lib-saved')), '카드 요약(_보관함.json): 음 수정 5 · 저장한 기기 ' + JSON.stringify(chips));
  ok(/비공개 저장소/.test(await p.textContent('#libSub')) && /scoreworks-library/.test(await p.textContent('#libSub')), '머리글: 비공개 저장소 이름');
  await p.fill('#libQ', '거문고'); await p.waitForTimeout(200); s = await L(p);
  ok(s.cards.join() === '아름다운나라,연습곡', '찾기 "거문고"(악기 이름으로도) ' + JSON.stringify(s.cards));
  await p.fill('#libQ', '연습'); await p.waitForTimeout(200); s = await L(p); ok(s.cards.join() === '연습곡', '찾기 "연습"');
  await p.fill('#libQ', ''); await p.click('#libFilt button:has-text("파트보만")'); s = await L(p); ok(s.cards.join() === '연습곡', '거르기 [파트보만]');
  await p.click('#libFilt button:has-text("전체")');
  await p.screenshot({ path: '/tmp/pwlib-home.png' });
  // 3. 곡 페이지
  await p.click('#libGrid .lib-card:first-child .lib-cv'); await p.waitForSelector('#libSong:not([hidden]) .lib-tile');
  await p.waitForFunction(() => document.querySelectorAll('#libSong .lib-hl li').length >= 2, null, { timeout: 5000 }).catch(() => {});
  const tiles = await p.$$eval('#libSong .lib-tile b', e => e.map(x => x.textContent));
  ok(tiles.join() === '대금,거문고,꽹과리', '곡 페이지: 파트보 타일(관악·현악·타악 순) ' + JSON.stringify(tiles));
  ok(/총보 열기/.test(await p.textContent('#libSong .lib-main')), '고른 파트보가 없으면 [총보 열기]');
  ok((await p.$$eval('#libSong .lib-hl li', e => e.map(x => x.textContent))).some(t => /41마디 대금/.test(t)), '저장 기록(commits)');
  await p.click('#libSong .lib-tile:has-text("대금")'); await p.waitForTimeout(150);
  ok(/총보 \+ 파트보 1 열기/.test(await p.textContent('#libSong .lib-main')) && await p.getAttribute('#libSong .lib-tile:has-text("대금")', 'aria-pressed') === 'true', '대금 고르면 [총보 + 파트보 1 열기]');
  await p.screenshot({ path: '/tmp/pwlib-song.png' });
  // 4. 열기: 총보 + 대금 파트보
  const n0 = blobs.length;
  await p.click('#libSong .lib-main'); await loaded(p);
  s = await L(p);
  const st = await p.evaluate(() => ({ file: document.getElementById('fileName').textContent, n: document.querySelectorAll('#extraFileList li').length, muted: [...document.querySelectorAll('.silenced, .qbtn')].length }));
  ok(/아름다운나라_총보/.test(st.file) && st.n === 1, '총보 + 파트보 1이 열림 ' + JSON.stringify(st));
  ok(blobs.length - n0 === 2 && s.cached.length >= 2, '파일 2개를 GitHub에서 받아 이 기기에 둠 ' + (blobs.length - n0));
  ok(s.cur && s.cur.folder === '아름다운나라' && s.cur.mode === 'both' && s.tbLib, '보관함 곡으로 기억 · 위 막대 [‹ 보관함] ' + JSON.stringify(s.cur && s.cur.folder));
  ok(/소리를 끄고/.test(await p.textContent('#msg')), '함께 연 파트보는 소리 끔 안내');
  await p.screenshot({ path: '/tmp/pwlib-open.png' });
  // 5. [‹ 보관함] → 그 곡 페이지
  await p.click('#tbLib'); await p.waitForTimeout(400); s = await L(p);
  ok(s.shown && s.song === '아름다운나라' && await p.evaluate(() => document.body.classList.contains('files-open')), '[‹ 보관함] → 보관함 한 쪽 + 그 곡 페이지');
  ok(await p.isVisible('#libSong .lib-local, #libSong .lib-fr.ok'), '곡 페이지: 이 기기에 받아 둠 표시');
  await p.screenshot({ path: '/tmp/pwlib-back.png' });
  // 6. 이 기기에서 열기 탭 → 예전 화면(올리기 칸), 다시 보관함
  await p.click('#lvTabFiles'); ok(await p.isHidden('#libView') && await p.isVisible('#drop'), '[이 기기에서 열기] 탭: 올리기 칸');
  await p.click('#lvTabLib'); ok(await p.isVisible('#libView'), '[악보 보관함] 탭으로 돌아옴');
  await p.click('#filesClose');
  // 6-1. 433번 [악보 닫기]: 보관함 곡을 닫으면 보관함 첫 화면(곡 페이지 아님), 보관함 곡 표시 없음
  await p.click('#closeBtn'); await p.waitForTimeout(500); s = await L(p);
  ok(await p.evaluate(() => document.body.classList.contains('welcome')) && s.shown && !s.cur && !s.song && !s.tbLib && s.cards.length === 2, '[악보 닫기] → 보관함 첫 화면 ' + JSON.stringify([s.shown, s.cur, s.song, s.tbLib, s.cards]));
  // 7. 새 탭: 같은 곡 다시 열기 = 받지 않음
  const q = await newPage(); await q.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 }).catch(() => {});
  const n1 = blobs.filter(x => x !== 'sha-idx').length;
  await q.click('#libGrid .lib-card:first-child .lib-go'); await loaded(q);
  ok(blobs.filter(x => x !== 'sha-idx').length === n1 && /아름다운나라_총보/.test(await q.textContent('#fileName')) && (await q.$$('#extraFileList li')).length === 1, '두 번째 열기(카드 ▶): 이 기기에 둔 파일로 · 고른 파트보 기억');
  // 8. 파트보만 있는 곡
  await q.evaluate(() => window.__lib && document.getElementById('tbLib').click()); await q.waitForTimeout(300);
  await q.click('.lib-crumb .lib-back'); await q.click('#libGrid .lib-card:has-text("연습곡") .lib-cv'); await q.waitForSelector('#libSong .lib-tile');
  ok(/파트보 2 열기/.test(await q.textContent('#libSong .lib-main')), '파트보만 있는 곡: [파트보 2 열기]');
  await q.click('#libSong .lib-main'); await loaded(q, '연습곡');
  const ps = await q.evaluate(() => document.querySelectorAll('#partsFileList li').length); s = await L(q);
  ok(ps === 2 && s.cur.folder === '연습곡' && s.cur.mode === 'parts', '파트보 2개를 모아 엶 ' + ps);
  // 8-1. 내려받기(12-28 사용자 '바로 다운로드도'): 곡 페이지 파일마다 · 모두(.zip) · 카드 ⬇
  const zipOk = f => require('child_process').execFileSync('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(z.testzip() or "OK"); print("|".join(z.namelist()))', f]).toString().trim().split('\n');
  await q.click('#tbLib'); await q.waitForTimeout(300); await q.click('.lib-crumb .lib-back'); await q.click('#libGrid .lib-card:has-text("아름다운나라") .lib-cv'); await q.waitForSelector('#libSong .lib-dlf');
  let [dw] = await Promise.all([q.waitForEvent('download'), q.click('#libSong .lib-dlf:has-text("총보")')]); await dw.saveAs('/tmp/pwlib-dl.pdf');
  ok((await L(q)).lastDl === '아름다운나라_총보.pdf' && fs.statSync('/tmp/pwlib-dl.pdf').size === fs.statSync(FILES['아름다운나라/아름다운나라_총보.pdf']).size, '곡 페이지 [⬇ 총보]: PDF 그대로 ' + (await L(q)).lastDl);   // 파일 이름은 앱이 정한 것(a.download — 시험 브라우저의 suggestedFilename은 "download")
  [dw] = await Promise.all([q.waitForEvent('download'), q.click('#libSong .lib-dlall:has-text("모두 받기")')]); await dw.saveAs('/tmp/pwlib-dl.zip');
  let z = zipOk('/tmp/pwlib-dl.zip');
  ok((await L(q)).lastDl === '아름다운나라.zip' && z[0] === 'OK' && z[1].split('|').sort().join() === Object.keys(FILES).filter(k => k.startsWith('아름다운나라/')).sort().join(), '[모두 받기]: zip(곡 폴더·파트보/ 그대로, CRC 맞음) ' + z.join(' '));
  await q.click('.lib-crumb .lib-back');
  [dw] = await Promise.all([q.waitForEvent('download'), q.click('#libGrid .lib-card:has-text("연습곡") .lib-dl')]); await dw.saveAs('/tmp/pwlib-dl2.zip'); z = zipOk('/tmp/pwlib-dl2.zip');
  ok(z[0] === 'OK' && z[1].split('|').length === 2, '카드 ⬇(파트보만 있는 곡): 곡 폴더째 zip(파트보 둘) ' + z.join(' '));
  [dw] = await Promise.all([q.waitForEvent('download'), q.click('#libGrid .lib-card:has-text("아름다운나라") .lib-dl')]);
  ok((await L(q)).lastDl === '아름다운나라.zip', '카드 ⬇: 곡 폴더째 zip(404번 — 총보 + 파트보)');
  await q.screenshot({ path: '/tmp/pwlib-dl.png' });
  // 9. 인터넷 없음: 지난 목록 + 받아 둔 곡만
  mode = 'off'; const o = await newPage(); await o.waitForTimeout(800); s = await L(o);
  ok(s.cards.length === 2 && /인터넷|받지 못했/.test(s.err) && /지난번/.test(await o.textContent('#libMsg')), '인터넷 없음: 이 기기에 둔 지난 목록 ' + s.err);
  await o.click('#libGrid .lib-card:has-text("아름다운나라") .lib-go'); await loaded(o);
  ok(/아름다운나라_총보/.test(await o.textContent('#fileName')), '인터넷 없이도 받아 둔 곡은 열림');
  // 10. 저장소를 찾지 못함(이름이 틀렸거나 토큰에 저장소가 없음): 안내 · 다음엔 파일 탭부터
  mode = '404'; await o.evaluate(() => { localStorage.removeItem('hapju-lib-list'); localStorage.removeItem('hapju-lib-tab'); });
  const e4 = await newPage(); await e4.waitForTimeout(800); s = await L(e4);
  ok(s.code === 404 && await e4.isVisible('#libSetup') && await e4.isVisible('#libSetupErr') && /찾지 못했습니다/.test(await e4.textContent('#libMsg')), '저장소 없음: 안내(만들기·토큰에 더하기) ' + s.err);
  const e5 = await newPage(); s = await L(e5);
  ok(s.tab === 'files' && await e5.isVisible('#lvTabs') && await e5.isVisible('.load-view .hero'), '저장소를 못 찾은 기기: 다음엔 [이 기기에서 열기] 탭부터');
  // 11. 휴대폰 너비
  mode = 'ok'; await e5.evaluate(() => localStorage.setItem('hapju-lib-tab', 'lib'));
  const ph = await newPage({ width: 390, height: 844 }); await ph.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 }).catch(() => {});
  const over = await ph.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(over <= 1, '휴대폰: 옆으로 넘치지 않음 ' + over);
  await ph.screenshot({ path: '/tmp/pwlib-phone.png' });
  await ph.click('#libGrid .lib-card:first-child .lib-cv'); await ph.waitForSelector('#libSong .lib-tile');
  ok(await ph.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, '휴대폰 곡 페이지: 넘치지 않음');
  await ph.screenshot({ path: '/tmp/pwlib-phone-song.png' });
  // 12. 목록으로 보기(403번 — 사용자 12-28 '리스트로 보기도 선택할 수 있도록')
  const lv = await newPage(); await lv.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 }).catch(() => {});
  const nCards = (await L(lv)).cards.length;
  ok((await L(lv)).view === 'card' && await lv.isVisible('#libViewSeg') && await lv.getAttribute('#libViewSeg button[data-v="card"]', 'aria-pressed') === 'true', '처음은 카드 보기 · [카드 | 목록] 단추');
  await lv.click('#libViewSeg button[data-v="list"]');
  s = await L(lv); const rows = await lv.$$eval('#libGrid .lib-row', e => e.map(x => x.querySelector('.lib-t').textContent + '|' + x.querySelector('.lib-f').textContent));
  ok(s.view === 'list' && rows.length === nCards && !(await lv.$('#libGrid .lib-card')) && rows.some(r => /^아름다운나라\|총보 · 파트보 3/.test(r)), '[목록]: 한 줄에 곡 이름·파일 수 ' + JSON.stringify(rows));
  ok(await lv.textContent('#libCcGrid .lib-row .lib-ric.no') === '1' && await lv.getAttribute('#libViewSeg button[data-v="list"]', 'aria-pressed') === 'true', '이번 연주회 줄도 목록(번호)');
  ok(await lv.evaluate(() => [...document.querySelectorAll('#libGrid .lib-row')].every(r => r.getBoundingClientRect().height < 80)), '줄 높이가 낮음(한눈에)');
  await lv.screenshot({ path: '/tmp/pwlib-list.png' });
  await lv.click('#libGrid .lib-row:has-text("연습곡") .lib-rm'); await lv.waitForSelector('#libSong .lib-tile');
  ok((await L(lv)).song === '연습곡', '줄을 누르면 곡 페이지');
  await lv.click('.lib-crumb .lib-back'); await lv.click('#libGrid .lib-row:has-text("아름다운나라") .lib-go'); await loaded(lv);
  ok(/아름다운나라_총보/.test(await lv.textContent('#fileName')), '줄의 ▶로 바로 열기');
  const lv2 = await newPage({ width: 390, height: 844 }); await lv2.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 }).catch(() => {});
  ok((await L(lv2)).view === 'list' && (await lv2.$$('#libGrid .lib-row')).length === nCards && await lv2.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, '다시 열어도 목록(기억) · 휴대폰에서 넘치지 않음');
  await lv2.screenshot({ path: '/tmp/pwlib-list-phone.png' });
  await lv2.click('#libViewSeg button[data-v="card"]');
  ok((await L(lv2)).view === 'card' && (await lv2.$$('#libGrid .lib-card')).length === nCards, '[카드]로 되돌림');

  console.log('— 13. (405번) 곡 페이지 경로 크게 · [악보 보관함] 탭 = 보관함 첫 화면');
  await lv2.setViewportSize({ width: 1280, height: 800 });
  const home = async pg => pg.evaluate(() => !document.getElementById('libHome').hidden && document.getElementById('libSong').hidden && window.__lib().song === null);
  await lv2.click('#libGrid .lib-card:has-text("연습곡") .lib-cv'); await lv2.waitForSelector('#libSong .lib-tile');
  const cr = await lv2.evaluate(() => { const b = document.querySelector('.lib-crumb .lib-back').getBoundingClientRect(), t = document.querySelector('.lib-crumb b'); return { h: b.height, w: b.width, fs: parseFloat(getComputedStyle(document.querySelector('.lib-crumb .lib-back')).fontSize), bg: getComputedStyle(document.querySelector('.lib-crumb .lib-back')).backgroundColor, tf: parseFloat(getComputedStyle(t).fontSize) }; });
  ok(cr.h >= 44 && cr.fs >= 16 && cr.tf >= 18 && !/rgba\(0, 0, 0, 0\)|transparent/.test(cr.bg), '경로가 큼(단추 높이·글자·바탕) ' + JSON.stringify(cr));
  await lv2.screenshot({ path: '/tmp/pwlib-crumb.png', clip: { x: 0, y: 0, width: 1280, height: 420 } });
  await lv2.click('#lvTabLib');
  ok(await home(lv2), '곡 페이지에서 [악보 보관함] 탭 → 보관함 첫 화면');
  await lv2.click('#libGrid .lib-card:has-text("연습곡") .lib-cv'); await lv2.waitForSelector('#libSong .lib-tile');
  await lv2.click('#lvTabFiles'); await lv2.click('#lvTabLib');
  ok(await home(lv2), '[이 기기에서 열기] 갔다가 [악보 보관함] 탭 → 보관함 첫 화면');
  await lv2.click('#libGrid .lib-card:has-text("연습곡") .lib-cv'); await lv2.waitForSelector('#libSong .lib-tile');
  await lv2.click('.lib-crumb .lib-back');
  ok(await home(lv2), '경로의 ‹ 악보 보관함 → 보관함 첫 화면');
  await lv2.setViewportSize({ width: 390, height: 844 });
  await lv2.click('#libGrid .lib-card:has-text("연습곡") .lib-cv'); await lv2.waitForSelector('#libSong .lib-tile');
  ok(await lv2.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1 && document.querySelector('.lib-crumb .lib-back').getBoundingClientRect().height >= 40), '휴대폰: 경로 단추 크게 · 넘치지 않음');
  await lv2.screenshot({ path: '/tmp/pwlib-crumb-phone.png', clip: { x: 0, y: 0, width: 390, height: 360 } });
  ok(!errs.length, '페이지 오류 0 ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? 'FAILS ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
