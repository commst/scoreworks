const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 346번 시험(화면 ② 같은 것 두 번 정리): 음원 저장은 '재생 설정 그대로'가 기본이고 범위·옵션은 [다르게 저장 ▸] 안,
//  따로 고치면 펼쳐짐·접으면 다시 재생 설정을 따름·다시 열어도 따로 정한 것은 펼쳐진 채, 연주 막대 [♩ 메트로놈] = [연주] 칸 메트로놈, 정보 줄 [📝 메모] 없음
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwsavediff.cjs [dist/index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = '52271c34', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const HTML = 'file://' + path.resolve(process.argv[2] || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr\.net\/npm\/pdfjs)/, r => r.abort());
  const load = async () => {
    await p.goto(HTML); await p.waitForFunction(() => window.__appReady === 'ok', null, { timeout: 30000 });
    await p.setInputFiles('#pdfInput', t);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
    await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); window.__layOpen && window.__layOpen(true); });
  };
  await load();
  await p.evaluate(() => document.getElementById('tab-save').click()); await p.waitForTimeout(300);
  const st = () => p.evaluate(() => ({ open: document.getElementById('saveDiff').open, pill: document.getElementById('saveLinkState').textContent, sum: document.getElementById('saveSummary').textContent,
    fromVis: document.getElementById('sFrom').checkVisibility(), sFrom: document.getElementById('sFrom').value, from: document.getElementById('from').value, saveVis: !!document.getElementById('saveBtn').offsetParent }));
  let s = await st();
  ok('처음: [다르게 저장] 접힘, 범위 칸 안 보임, 저장 단추·요약 보임', !s.open && !s.fromVis && s.saveVis && /마디/.test(s.sum) && s.pill === '재생 설정과 같음', JSON.stringify(s));
  await p.evaluate(() => { const f = document.getElementById('from'); f.value = '3'; f.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(200);
  s = await st(); ok('재생 시작 마디를 바꾸면 저장도 따라감(접힌 채)', s.sFrom === '3' && !s.open && /^3~/.test(s.sum), JSON.stringify(s));
  await p.click('#saveDiff > summary'); await p.waitForTimeout(200);
  s = await st(); ok('[다르게 저장] 누르면 펼침(아직 재생 설정과 같음)', s.open && s.fromVis && s.pill === '재생 설정과 같음', JSON.stringify(s));
  await p.fill('#sFrom', '5'); await p.dispatchEvent('#sFrom', 'change'); await p.waitForTimeout(200);
  s = await st(); ok('저장 칸을 따로 고치면 저장용 설정', s.pill === '저장용 설정' && /^5~/.test(s.sum), JSON.stringify(s));
  await p.click('#saveDiff > summary'); await p.waitForTimeout(300);
  s = await st(); ok('접으면 다시 재생 설정을 따름', !s.open && s.pill === '재생 설정과 같음' && s.sFrom === s.from, JSON.stringify(s));
  await p.click('#saveDiff > summary'); await p.waitForTimeout(200); await p.fill('#sFrom', '6'); await p.dispatchEvent('#sFrom', 'change'); await p.waitForTimeout(1500);   // 설정 자동 저장
  await load(); await p.evaluate(() => document.getElementById('tab-save').click()); await p.waitForTimeout(300);
  s = await st(); ok('다시 열어도 따로 정한 저장 설정은 펼쳐진 채', s.open && s.pill === '저장용 설정' && s.sFrom === '6', JSON.stringify(s));
  await p.click('#sSync'); await p.waitForTimeout(300);
  s = await st(); ok('[재생 설정 가져오기]면 접힘', !s.open && s.pill === '재생 설정과 같음', JSON.stringify(s));
  // 연주 막대 [♩ 메트로놈]
  const m = () => p.evaluate(() => ({ chk: document.getElementById('optMetro').checked, pr: document.getElementById('dockMetro').getAttribute('aria-pressed'), vis: !!document.getElementById('dockMetro').offsetParent, save: !!document.getElementById('saveJump') }));
  let a = await m(); ok('연주 막대: [음원 저장] 없음, [♩ 메트로놈] 보임', !a.save && a.vis && a.pr === String(a.chk), JSON.stringify(a));
  await p.click('#dockMetro'); await p.waitForTimeout(200);
  let c = await m(); ok('[♩ 메트로놈] 누르면 연주 칸 메트로놈이 바뀜', c.chk === !a.chk && c.pr === String(c.chk), JSON.stringify(c));
  await p.evaluate(() => document.getElementById('tab-play') && document.getElementById('tab-play').click()); await p.waitForTimeout(200);
  await p.evaluate(() => { const x = document.getElementById('optMetro'); x.checked = !x.checked; x.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(200);
  c = await m(); ok('연주 칸 메트로놈을 바꾸면 단추도', c.chk === a.chk && c.pr === String(c.chk), JSON.stringify(c));
  // 정보 줄 [📝 메모] 없음
  ok('마디 정보 줄에 [📝 메모] 없음', await p.evaluate(() => !document.querySelector('#svInfo .si-memo')));
  ok('페이지 오류 없음', !errs.length, errs.join(' | '));
  await b.close(); console.log(fail ? `FAIL ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
