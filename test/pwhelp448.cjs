// 448번 시험: [? 사용법] = HTML 설명서(manual/) — 웹 주소처럼 열어창·검색·닫기·Esc·화면 색·다시 열기(인터넷 없이는 pwoffline). 파일로 연 앱에서 못 받았을 때 안내
// node test/pwhelp448.cjs [그림 넣을 폴더]
const { chromium, devices } = require('playwright'), path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.join(__dirname, '..'), SHOT = process.argv[2]; let bad = 0; const ok = (n, v, x) => { console.log((v ? 'ok   ' : 'FAIL ') + n + (x === undefined ? '' : ' — ' + x)); if (!v) bad++; };
const T = { '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/scoreworks/, '').replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(k => srv.listen(0, k)); const U = `http://127.0.0.1:${srv.address().port}/scoreworks/`, b = await chromium.launch(); const dv = n => { const d = Object.assign({}, devices[n]); delete d.defaultBrowserType; return d; };
  const one = async ([nm, o]) => {
    const c = await b.newContext(o), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await c.route(u => !/127\.0\.0\.1/.test(u.hostname), r => r.abort());
    await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto(U); await p.waitForTimeout(700); ok(nm + ' 열기 전에는 설명서를 받지 않음', !(await p.getAttribute('#hvFrame', 'src')));
    await p.click('#helpBtn'); await p.waitForFunction(() => document.getElementById('hvWait').textContent === ''); const f = p.frame({ url: /manual/ }); ok(nm + ' 창 안에 설명서', await f.isVisible('#v-home h1'));
    const g = await p.evaluate(() => { const r = document.getElementById('hvFrame').getBoundingClientRect(), h = document.querySelector('#helpView .lv-head'); return { h: r.height / innerHeight, head: h.offsetHeight, over: [...h.querySelectorAll('.btn')].some(x => { const q = x.getBoundingClientRect(); return q.width && (q.right > innerWidth + 1 || q.left < -1 || x.scrollWidth > x.clientWidth + 1); }) || document.documentElement.scrollWidth > innerWidth + 1 }; });
    ok(nm + ' 설명서가 화면을 채우고 단추가 넘치지 않음', g.h > .78 && !g.over && g.head < 64, JSON.stringify(g)); if (SHOT) await p.screenshot({ path: `${SHOT}/app_${nm}.png` });
    await f.fill('#q', '구간 반복'); await f.click('.res li a'); await f.waitForSelector('.flash'); ok(nm + ' 찾아서 가기', await f.evaluate(() => location.hash) === '#s4');
    await f.focus('main'); await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok(nm + ' 설명서 안에서 Esc → 닫힘', !(await p.isVisible('#helpView')));
    await p.click('#helpBtn'); await p.waitForTimeout(200); ok(nm + ' 다시 열면 보던 자리', await f.isVisible('#s4')); await p.click('#histBtn'); await p.waitForTimeout(300); ok(nm + ' 이력 창', await p.isVisible('.hist-dlg')); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    if (await p.isVisible('#helpView')) await p.click('#helpClose'); ok(nm + ' [닫기]', !(await p.isVisible('#helpView')));
    await p.evaluate(() => window.__theme.set('hongmae')); await p.waitForTimeout(300); ok(nm + ' 앱 화면 색을 따라감', await f.evaluate(() => document.documentElement.dataset.pal) === 'hongmae');
    ok(nm + ' 오류 없음', !errs.length, errs.join(' | ')); await c.close();
  };
  await Promise.all([['휴대폰', dv('iPhone 13')], ['태블릿', dv('iPad Mini')]].map(one)); await one(['PC', { viewport: { width: 1280, height: 800 } }]);
  const c = await b.newContext({ viewport: { width: 1000, height: 700 } }), p = await c.newPage(); await c.route(/^https?:/, r => r.abort()); await p.goto('file://' + ROOT + '/dist/index.html'); await p.waitForTimeout(600); await p.click('#helpBtn');
  ok('파일로 연 앱은 웹 주소의 설명서', /^https:\/\/commst\.github\.io\/scoreworks\/manual\/index\.html\?app=1$/.test(await p.getAttribute('#hvFrame', 'src'))); await p.waitForFunction(() => /열지 못했습니다/.test(document.getElementById('hvWait').textContent), null, { timeout: 15000 }).then(() => ok('못 받으면 안내', true), () => ok('못 받으면 안내', false)); await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok('그래도 Esc로 닫힘', !(await p.isVisible('#helpView')));
  await b.close(); srv.close(); console.log(bad ? bad + '개 실패' : '모두 통과'); process.exit(bad ? 1 : 0);
})();
