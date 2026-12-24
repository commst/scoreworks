const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 257번 시험(외부 UI 점검 aside 결과): ① 예시 장단 인식 악보·정간보에 음이 그려짐 ② [총보 추가] 등 라벨을 Tab·Enter로
// ③ 악보 파일 창 안에서 Tab이 돎 ④ 예시 장단은 MusicXML·MIDI 저장·✎ 편집이 흐림(악보를 올리면 켜짐) ⑤ 마디 범위 칸을 누르자마자 쳐도 가까운 값으로
// ⑥ 마디 이동 단추 이름 '이전 마디로'·'다음 마디로', 단계 번호는 스크린리더가 읽지 않음
// NODE_PATH=/opt/npm-tools/node_modules node test/pwui257.cjs
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html'), SM = __SWR + '/samples/', t = '/tmp/pick-9203ad49.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith('9203ad49')), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/';
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForTimeout(1000);
  // ② 라벨
  ok('② [총보 추가] 라벨이 Tab으로 감', await p.evaluate(() => document.getElementById('pdfInputLabel').tabIndex === 0));
  ok('⑥ 단계 번호 aria-hidden', await p.evaluate(() => [...document.querySelectorAll('.sn, .hs-n')].every(e => e.getAttribute('aria-hidden') === 'true')));
  await p.evaluate(() => window.__demo()); await p.waitForTimeout(800);
  // ④
  const d = await p.evaluate(() => ['exportXmlBtn', 'exportMidiBtn', 'svEdit'].map(id => document.getElementById(id).disabled));
  ok('④ 예시 장단: MusicXML·MIDI 저장·편집 흐림', d.every(Boolean), JSON.stringify(d));
  ok('⑥ 마디 이동 이름', await p.evaluate(() => document.getElementById('jumpBack').getAttribute('aria-label') === '이전 마디로' && document.getElementById('jumpFwd').getAttribute('aria-label') === '다음 마디로'));
  // ① 인식 악보·정간보
  await p.click('#viewRec'); await p.waitForFunction(() => document.querySelectorAll('#recWrap g.note').length > 0, null, { timeout: 60000 }).catch(() => {});
  const rn = await p.evaluate(() => document.querySelectorAll('#recWrap g.note').length);
  ok('① 예시 장단 인식 악보에 음표', rn > 40, 'notes ' + rn);
  await p.click('#viewMore'); await p.waitForTimeout(150); await p.click('#viewJg'); await p.waitForTimeout(2000);   // 351번: 정간보는 [더 보기 ▾] 안
  const jn = await p.evaluate(() => [...document.querySelectorAll('#jgWrap .jg-sub')].filter(x => x.textContent.trim()).length);
  ok('① 예시 장단 정간보에 구음', jn > 30, 'cells ' + jn);
  await p.click('#viewScore').catch(() => {});
  // ⑤ 누르자마자 치기
  const v = () => p.evaluate(() => [document.getElementById('from').value, document.getElementById('to').value]);
  const typ = async (id, s) => { await p.click('#' + id); await p.keyboard.type(s); await p.keyboard.press('Enter'); await p.waitForTimeout(300); };
  await typ('from', '9'); ok('⑤ 시작 9(끝 8) → 8', (await v()).join() === '8,8', (await v()).join());
  await typ('from', '5'); await typ('to', '3'); ok('⑤ 시작 5, 끝 3 → 3·3', (await v()).join() === '3,3', (await v()).join());
  await typ('from', '2'); await typ('to', '6'); ok('⑤ 2~6 그대로', (await v()).join() === '2,6', (await v()).join());
  // ③ 악보 파일 창 Tab 돌기
  await p.click('#filesBtn'); await p.waitForTimeout(500);
  let out = false; for (let i = 0; i < 25; i++) { await p.keyboard.press('Tab'); if (!(await p.evaluate(() => !!document.activeElement.closest('#loadView')))) { out = true; break; } }
  ok('③ 악보 파일 창에서 Tab이 창 밖으로 나가지 않음', !out);
  await p.evaluate(() => document.getElementById('pdfInputLabel').focus());
  const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null), p.keyboard.press('Enter')]);
  ok('② 라벨에서 Enter → 파일 고르기 창', !!fc);
  if (fc) await fc.setFiles(t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 }).catch(() => {});
  await p.waitForTimeout(800);
  const d2 = await p.evaluate(() => ['exportXmlBtn', 'exportMidiBtn', 'svEdit'].map(id => document.getElementById(id).disabled));
  ok('④ 악보를 올리면 MusicXML·MIDI·편집이 켜짐', d2.every(x => !x), JSON.stringify(d2));
  ok('페이지 오류 0', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close();
  console.log(fail ? `FAILED ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
