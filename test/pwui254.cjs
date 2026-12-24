const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 254번 시험(사용자 문제점 7·8): ⑦ 숫자 칸(재생 막대 마디 범위 등)을 누르고 치면 치는 숫자로 바뀜('170'에 4 → '4', 예전 '1704')
// ⑧ [따라가기]가 [보기 설정 ▾] 밖, 바로 왼쪽에 보임(345번부터 PC도 '따라가기'만), 끄고 켜기가 저장됨
// NODE_PATH=/opt/npm-tools/node_modules node test/pwui254.cjs [phone]
const { chromium, devices } = require('playwright'); const path = require('path'), fs = require('fs');
const phone = process.argv[2] === 'phone', SM = __SWR + '/samples/', t = '/tmp/pick-9203ad49.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith('9203ad49')), t);
const HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + (phone ? 'phone ' : 'pc ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(1500); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  const tap = async id => { const r = await p.evaluate(id => { const e = document.getElementById(id); e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, id); if (phone) await p.touchscreen.tap(r[0], r[1]); else await p.mouse.click(r[0], r[1]); await p.waitForTimeout(300); };
  const val = id => p.evaluate(id => document.getElementById(id).value, id);
  if (phone) { await p.click('#dockMore'); await p.waitForTimeout(400); }   // 348번: 휴대폰 구간·마디 이동은 연주 막대 서랍 안
  // ⑦
  const to0 = await val('to');
  await tap('to'); await p.keyboard.type('4', { delay: 120 }); await p.waitForTimeout(300);
  ok(`⑦ 끝 마디 칸(${to0})을 누르고 4 → 4`, (await val('to')) === '4', await val('to'));
  await p.keyboard.press('Tab'); await p.waitForTimeout(300);
  await tap('from'); await p.keyboard.type('3', { delay: 120 }); await p.waitForTimeout(300);
  ok('⑦ 시작 마디 칸(1)을 누르고 3 → 3', (await val('from')) === '3', await val('from'));
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await tap('jumpN'); await p.keyboard.type('2', { delay: 120 }); await p.waitForTimeout(300);
  ok('⑦ 마디 이동 칸(4)을 누르고 2 → 2', (await val('jumpN')) === '2', await val('jumpN'));
  // ⑧
  if (phone) { await p.click('#svMore'); await p.waitForTimeout(300); }   // 290번: 휴대폰은 도구줄을 펼쳐야 따라가기가 보임
  const pos = await p.evaluate(() => { const f = document.querySelector('.sv-tools .sv-follow'), m = document.getElementById('svMore'), pop = document.getElementById('svPop');
    const fr = f.getBoundingClientRect(), mr = m.getBoundingClientRect(); return { vis: fr.width > 0 && fr.height > 0, inPop: pop.contains(f), leftOf: fr.right <= mr.left + 1 && Math.abs((fr.top + fr.bottom) / 2 - (mr.top + mr.bottom) / 2) < 20, text: f.textContent.trim(), shown: getComputedStyle(f.querySelector('.sv-follow-l')).display !== 'none' }; });
  ok('⑧ 따라가기가 보기 설정 밖에 보임', pos.vis && !pos.inPop, JSON.stringify(pos));
  if (!phone) ok('⑧ [보기 설정 ▾] 바로 왼쪽', pos.leftOf);
  ok("⑧ '따라가기'만(345번부터 PC도 — 도구 줄 한 줄)", !pos.shown);
  await p.evaluate(() => document.querySelector('.sv-tools .sv-follow input').click()); await p.waitForTimeout(200);
  ok('⑧ 눌러 끄기', !(await p.evaluate(() => document.getElementById('svFollow').checked)));
  ok('⑧ 끈 것이 기억됨', await p.evaluate(() => { const k = Object.keys(localStorage).find(x => /"follow"/.test(localStorage.getItem(x) || '')); return !!k && JSON.parse(localStorage.getItem(k)).follow === false; }));
  await p.evaluate(() => document.querySelector('.sv-tools .sv-follow input').click());
  ok('페이지 오류 0', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close();
  console.log(fail ? `FAILED ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
