// HTML 설명서(manual/index.html) 화면 시험: 묶음·바로가기·검색·색인·그림·좁은 화면. node test/pwmanual.cjs [그림 넣을 폴더]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.join(__dirname, '..'), SHOT = process.argv[2], PT = process.env.PRETENDARD || '';
let bad = 0; const ok = (n, v, x) => { console.log((v ? 'ok   ' : 'FAIL ') + n + (x === undefined ? '' : ' — ' + x)); if (!v) bad++; };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': { '.html': 'text/html; charset=utf-8', '.webp': 'image/webp' }[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(k => srv.listen(0, k)); const U = `http://127.0.0.1:${srv.address().port}/manual/`, b = await chromium.launch();
  const open = async o => { const c = await b.newContext(o), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.route(/cdn\.jsdelivr\.net/, r => { const f = PT && path.join(PT, new URL(r.request().url()).pathname.split('/dist/')[1]); return f && fs.existsSync(f) ? r.fulfill({ path: f, headers: { 'access-control-allow-origin': '*' } }) : r.abort(); }); await p.goto(U); return p; };
  const shot = async (p, n) => { if (SHOT) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(SHOT, n + '.png') }); } };
  const p = await open({ viewport: { width: 1280, height: 860 } });
  ok('첫 쪽', await p.isVisible('#v-home h1')); await shot(p, 'pc_home');
  const dead = await p.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href').slice(1)).filter(h => !/^(home|index)$/.test(h) && !document.getElementById(h))); ok('바로가기 모두 갈 곳 있음', !dead.length, dead.join());
  const dup = await p.evaluate(() => { const s = [...document.querySelectorAll('[id]')].map(e => e.id); return s.filter((x, i) => s.indexOf(x) !== i); }); ok('id 겹침 없음', !dup.length, dup.join());
  const im = await p.evaluate(async () => { const L = [...new Set([...document.images].map(i => i.getAttribute('src')).filter(Boolean))], r = []; for (const s of L) if (!(await fetch(s)).ok) r.push(s); return [L.length, r.join()]; }); ok('그림 모두 있음', !im[1], im.join(' '));
  await p.goto(U + '#s9-6'); await p.waitForTimeout(400); const y = await p.evaluate(() => document.getElementById('s9-6').getBoundingClientRect().top); ok('주소로 바로 그 절', y > 50 && y < 130, Math.round(y)); ok('왼쪽 차례에 지금 절', await p.textContent('.side .sub a.on') === '마디 메모: 마디마다 글 남기기'); await shot(p, 'pc_ch9');
  const Q = [['구간 반복', 's4'], ['템포', 's3-3|s5|s12-2'], ['소리가 안 나요', 's15'], ['마이크 끊김', 's17-1|s17-5'], ['ㅁㄷㅁㅁ', 's9-6'], ['메모pdf저장', 's9-6|s17-3'], ['인터넷 없이', 's13|s1-3'], ['프린트', 's9-2|s6-1'], ['내 파트만', 's3-5|s17-2|s9-2'], ['메트로놈', 's2|s12-3'], ['토큰', 's14-1|s18-1'], ['페달', 's17-1|s17-5'], ['파트보만 있을 때', 's17-2|s6'], ['볼륨', 's12-5|s3-2'], ['악보가 사라졌어요', 's13'], ['rit', 's5-2']];
  for (const [q, w] of Q) { await p.fill('#q', q); const L = await p.$$eval('.res li a', a => a.slice(0, 3).map(x => x.getAttribute('href').slice(1))); ok('찾기 ' + q, L.some(x => w.split('|').includes(x)), L.join(' ')); if (q === '구간 반복') await shot(p, 'pc_search'); }
  await p.fill('#q', 'ㅋㅌ쿼티'); ok('없는 말', /찾은 곳이 없습니다/.test(await p.textContent('.res'))); await p.fill('#q', '<img src=x>'); ok('글자 그대로', await p.$$eval('.res h1 img', a => a.length) === 0);
  await p.fill('#q', '소리가 안 나요'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); ok('Enter → 그 줄 노랑', await p.evaluate(() => { const f = document.querySelector('.flash'), r = f && f.getBoundingClientRect(); return !!f && /소리가 안 나요/.test(f.textContent) && r.top > 0 && r.bottom < innerHeight; })); await shot(p, 'pc_hit');
  await p.goBack(); ok('뒤로 가기', await p.evaluate(() => location.hash === '#s9-6' && document.getElementById('s9').offsetParent !== null));
  await p.keyboard.press('/'); ok('/ → 찾기 칸', await p.evaluate(() => document.activeElement.id === 'q')); await p.goto(U + '#index'); await shot(p, 'pc_index');
  await p.goto(U + '#s3-1'); await p.click('#s3 ~ figure button'); ok('그림 크게', await p.evaluate(() => document.getElementById('zoom').open)); await p.keyboard.press('Escape'); ok('Esc로 닫힘', !(await p.evaluate(() => document.getElementById('zoom').open))); ok('오류 없음(PC)', !p.errs.length, p.errs.join());
  const wide = q => q.evaluate(async () => { const r = []; for (const h of ['home', 'index', ...[...document.querySelectorAll('.ch h2')].map(x => x.id)]) { location.hash = h; await new Promise(k => setTimeout(k, 40)); const d = document.documentElement; if (d.scrollWidth > d.clientWidth) r.push(h + ':' + d.scrollWidth); } return r.join(' '); });
  for (const [n, o] of [['phone', { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['small', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }], ['tablet', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }], ['wide', { viewport: { width: 1180, height: 820 } }]]) {
    const m = await open(o); const w = await wide(m); ok(n + ' 옆으로 넘침 없음', !w, w);
    if (n === 'phone' || n === 'tablet') { await m.goto(U + '#home'); await shot(m, n + '_home'); await m.goto(U + '#s17-7'); await shot(m, n + '_table'); await m.click('#menuBtn'); await m.waitForTimeout(300); ok(n + ' 차례 서랍', await m.isVisible('#side')); await shot(m, n + '_nav'); await m.click('.side a[href="#s4"]'); await m.waitForTimeout(300); ok(n + ' 고르면 닫힘', !(await m.isVisible('#side'))); await shot(m, n + '_ch4'); await m.fill('#q', '연습 번호'); await shot(m, n + '_search'); }
    ok(n + ' 오류 없음', !m.errs.length, m.errs.join());
  }
  const d = await open({ viewport: { width: 1180, height: 820 }, colorScheme: 'dark' }); await d.goto(U + '#s2'); await shot(d, 'dark');
  await b.close(); srv.close(); console.log(bad ? bad + '개 실패' : '모두 통과'); process.exit(bad ? 1 : 0);
})();
