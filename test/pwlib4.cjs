const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 404번 시험: 보관함 화면의 액세스 토큰(사용자 12-28 '악보보관함에도 access token을 입력할 수 있는 화면' · '저장되었으면 저장된 상태로, 없으면 입력창')
// + 보관함 메인 ⬇ = 곡 폴더째 .zip(사용자 12-28 '총보 파트보 모두 포함해서 폴더째로 zip')
// 토큰 없는 기기: [관리자 · 악보 보관함] → 입력창만 → 잘못된 글자 알림 → 저장하면 탭·상태 줄(가린 토큰·연결됨·곡 수)·[저장] 칸 단추,
// [바꾸기]·[취소], 저장소를 못 찾으면 상태 줄이 빨갛게, [지우기]면 다시 입력창. 배포본(index.html)을 commst.github.io 주소로 띄움
// NODE_PATH=/opt/npm-tools/node_modules node test/pwlib4.cjs
const { chromium } = require('playwright'); const fs = require('fs'); const crypto = require('crypto');
const SM = process.env.SAMPLES || __SWR + '/samples/'; const sample = pre => SM + fs.readdirSync(SM).find(f => f.startsWith(pre));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const CORS = { 'access-control-allow-origin': '*' };
const bsha = buf => crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf])).digest('hex');
const FILES = { '아름다운나라/아름다운나라_총보.pdf': fs.readFileSync(sample('1aeefe07')), '아름다운나라/파트보/대금.pdf': fs.readFileSync(sample('0864d10f')), '아름다운나라/파트보/거문고.pdf': fs.readFileSync(sample('14f8edf6')) };
const BLOB = {}; for (const [k, b] of Object.entries(FILES)) BLOB[bsha(b)] = b;
const TOKEN = 'github_pat_11ABCDEFG0123456789_zyxwvutsrqponmlkjihgfedcba9876';
let mode = 'ok'; const auth = [];
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
  const errs = []; const LIBAPI = 'https://api.github.com/repos/commst/scoreworks-library';
  const newPage = async vp => { const p = await ctx.newPage(); if (vp) await p.setViewportSize(vp); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(u => u.href.startsWith('https://raw.githubusercontent.com/'), r => r.fulfill({ status: 404, headers: CORS, body: '' }));
    await p.route(u => u.href.startsWith('https://api.github.com/repos/commst/scoreworks/'), r => r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*' } }) : r.fulfill({ status: 404, headers: CORS, contentType: 'application/json', body: '{}' }));
    await p.route(u => u.href.startsWith(LIBAPI), r => {
      const q = r.request(), path = decodeURIComponent(new URL(q.url()).pathname.slice('/repos/commst/scoreworks-library'.length));
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,POST,PATCH' } });
      auth.push(q.headers()['authorization'] || '');
      const J = (o, st) => r.fulfill({ status: st || 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(o) });
      if (mode === '404') return J({ message: 'Not Found' }, 404);
      if (path === '') return J({ default_branch: 'main', private: true, html_url: 'https://github.com/commst/scoreworks-library', permissions: { push: true } });
      if (path === '/git/trees/main') { const t = Object.entries(FILES).map(([k, bf]) => ({ path: k, type: 'blob', sha: bsha(bf), size: bf.length })); t.push({ path: '아름다운나라', type: 'tree', sha: 'd1' }, { path: '아름다운나라/파트보', type: 'tree', sha: 'd2' }); return J({ tree: t, truncated: false }); }
      if (path.startsWith('/git/blobs/')) { const bf = BLOB[path.slice(11)]; return bf ? r.fulfill({ status: 200, headers: CORS, contentType: 'application/octet-stream', body: bf }) : J({ message: 'Not Found' }, 404); }
      return J({ message: 'Not Found' }, 404);
    });
    await p.route(u => u.protocol === 'https:' && !/^(cdn\.jsdelivr\.net|commst\.github\.io|api\.github\.com|raw\.githubusercontent\.com)$/.test(u.hostname), r => r.abort());
    await p.route('https://commst.github.io/scoreworks/**', r => { const f = r.request().url().split('/scoreworks/')[1].split('?')[0] || 'index.html'; const fp = __SWR + '/scoreplay/' + f; return fs.existsSync(fp) ? r.fulfill({ path: fp, headers: CORS }) : r.fulfill({ status: 404, body: '' }); });
    await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok'); await p.waitForTimeout(600); return p; };
  const L = p => p.evaluate(() => window.__lib());
  // 1. 토큰 없는 기기: 탭 없이 [관리자 · 악보 보관함]만
  const p = await newPage(); let s = await L(p);
  ok(!s.on && s.admin && !(await p.isVisible('#lvTabs')) && await p.isVisible('#lvLibAdminBtn') && await p.isVisible('.load-view .hero'), '토큰 없음: 첫 화면 그대로 + 작은 [관리자 · 악보 보관함]');
  await p.click('#lvLibAdminBtn'); s = await L(p);
  ok(s.tab === 'lib' && s.tok === 'form' && await p.isVisible('#libTokIn') && await p.isVisible('#lvTabs') && !(await p.isVisible('#libGrid')) && !(await p.isVisible('.lib-head')) && !(await p.isVisible('#libTokCancel')), '누르면 보관함 탭에 토큰 입력창만(취소 없음)');
  ok(await p.evaluate(() => document.activeElement && document.activeElement.id === 'libTokIn'), '입력칸에 바로 커서');
  await p.screenshot({ path: '/tmp/pwlib4-form.png' });
  await p.click('#lvTabFiles'); s = await L(p);
  ok(s.tab === 'files' && s.admin && !(await p.isVisible('#lvTabs')), '[이 기기에서 열기]로 돌아가면 다시 작은 단추만');
  // 2. 잘못된 글자 → 알림, 맞는 토큰 → 저장 · 상태 줄
  await p.click('#lvLibAdminBtn'); await p.fill('#libTokIn', 'abc 123'); await p.click('#libTokSave');
  ok(/토큰이 아닌 것 같아요/.test(await p.textContent('#libTokMsg')) && !(await p.evaluate(() => localStorage.getItem('hapju-gh-token'))), '토큰이 아닌 글자: 알림 · 저장 안 함');
  await p.fill('#libTokIn', '  ' + TOKEN + ' '); await p.press('#libTokIn', 'Enter');
  await p.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 }).catch(() => {});
  await p.waitForFunction(() => /연결됨/.test(document.getElementById('libTokConn').textContent), null, { timeout: 5000 }).catch(() => {});
  s = await L(p);
  ok(await p.evaluate(() => localStorage.getItem('hapju-gh-token')) === TOKEN && auth.includes('Bearer ' + TOKEN), '저장: 앞뒤 빈칸 뺀 토큰으로 보관함에 연결');
  ok(s.on && s.tok === 'saved' && await p.isVisible('#libGrid') && await p.isVisible('.lib-head') && s.cards.join() === '아름다운나라', '저장 뒤: 보관함 목록 · 토큰 상태 줄');
  const mask = await p.textContent('#libTokMask'), conn = await p.textContent('#libTokConn');
  ok(/액세스 토큰 저장됨/.test(await p.textContent('#libTokSt')) && mask === 'github_pat_…9876' && !mask.includes('ABCDEFG') && /보관함 연결됨 · 곡 1/.test(conn), '상태 줄: 저장됨 · 가린 토큰 ' + mask + ' · ' + conn);
  ok(!(await p.evaluate(() => document.getElementById('ghSave').hidden)), '[저장] 칸 공유 저장 단추도 켜짐(같은 토큰)');
  await p.screenshot({ path: '/tmp/pwlib4-saved.png' });
  // 3. [바꾸기] · [취소]
  await p.click('#libTokChange'); s = await L(p);
  ok(s.tok === 'form' && await p.isVisible('#libTokCancel') && /바꾸기/.test(await p.textContent('#libTokH')) && await p.isVisible('#libGrid'), '[바꾸기]: 입력창(취소 있음) · 목록은 그대로');
  await p.click('#libTokCancel'); ok((await L(p)).tok === 'saved', '[취소]: 상태 줄로');
  // 4. 메인 ⬇ = 곡 폴더째 zip
  const zipOk = f => require('child_process').execFileSync('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(z.testzip() or "OK"); print("|".join(z.namelist()))', f]).toString().trim().split('\n');
  ok(/곡 폴더째 내려받기 \(\.zip · 총보 \+ 파트보 2/.test(await p.getAttribute('#libGrid .lib-card .lib-dl', 'title')), '카드 ⬇ 안내: 곡 폴더째 .zip(총보 + 파트보 2)');
  let [dw] = await Promise.all([p.waitForEvent('download'), p.click('#libGrid .lib-card .lib-dl')]); await dw.saveAs('/tmp/pwlib4.zip'); let z = zipOk('/tmp/pwlib4.zip');
  ok((await L(p)).lastDl === '아름다운나라.zip' && z[0] === 'OK' && z[1].split('|').sort().join() === Object.keys(FILES).sort().join(), '카드 ⬇: 총보 + 파트보 모두 폴더 모양 그대로 zip ' + z[1]);
  await p.click('#libViewSeg button[data-v="list"]');
  [dw] = await Promise.all([p.waitForEvent('download'), p.click('#libGrid .lib-row .lib-dl')]); await dw.saveAs('/tmp/pwlib4b.zip'); z = zipOk('/tmp/pwlib4b.zip');
  ok(z[0] === 'OK' && z[1].split('|').length === 3, '목록 ⬇도 곡 폴더째 zip');
  await p.click('#libViewSeg button[data-v="card"]');
  // 5. 저장소를 못 찾음 → 상태 줄 빨강
  mode = '404'; await p.click('#libReload'); await p.waitForFunction(() => /열 수 없어요/.test(document.getElementById('libTokConn').textContent), null, { timeout: 8000 }).catch(() => {});
  ok(/열 수 없어요/.test(await p.textContent('#libTokConn')) && await p.evaluate(() => document.getElementById('libTokSt').classList.contains('bad')) && /찾지 못했습니다|열 수 없|권한/.test(await p.textContent('#libMsg')) && /\[바꾸기\]/.test(await p.textContent('#libSetupErr')), '저장소 못 찾음: 상태 줄 빨강 · 알림(지난 목록은 그대로) · 안내 글에 [바꾸기]');
  await p.screenshot({ path: '/tmp/pwlib4-bad.png' });
  // 6. 새로 연 기기(저장소 못 찾은 적 있음)도 보관함 탭에서 상태 줄을 봄
  const q = await newPage(); s = await L(q);
  ok(s.on && await q.isVisible('#lvTabs') && !s.admin, '토큰 있는 기기: 탭이 보임(작은 단추는 숨김)');
  await q.click('#lvTabLib'); await q.waitForFunction(() => /열 수 없어요/.test(document.getElementById('libTokConn').textContent), null, { timeout: 8000 }).catch(() => {});
  ok((await L(q)).tok === 'saved' && /열 수 없어요/.test(await q.textContent('#libTokConn')), '보관함 탭: 토큰 저장됨 + 연결 안 됨 안내');
  // 7. [지우기] → 입력창
  mode = 'ok'; await q.click('#libTokClear'); s = await L(q);
  ok(!s.on && s.tok === 'form' && !(await q.evaluate(() => localStorage.getItem('hapju-gh-token'))) && await q.isVisible('#lvTabs') && /지웠습니다/.test(await q.textContent('#libTokMsg')) && await q.evaluate(() => document.getElementById('ghSave').hidden), '[지우기]: 토큰 지움 · 입력창 · [저장] 칸 단추도 꺼짐');
  // 8. 휴대폰
  const ph = await newPage({ width: 390, height: 844 }); await ph.click('#lvLibAdminBtn');
  ok((await L(ph)).tok === 'form' && await ph.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, '휴대폰: 입력창 · 넘치지 않음');
  await ph.screenshot({ path: '/tmp/pwlib4-phone.png' });
  ok(!errs.length, '페이지 오류 0 ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? 'FAILS ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
