const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 360번 시험(점검 기능 ⑦): 재생 중 줄 켜고 끄기·소리 크기 — 멈추지 않고 뒤에서 바꾼 소리를 만들어 같은 자리에서 바꿔 끼움
//  ① 재생 중 줄 하나 끄기 → 계속 재생, 연주 글 '바꾸는 중…' → 새 소리로 바뀜(그 줄 음 없음), 처음으로 돌아가지 않음
//  ② 재생 중 소리 크기 바꾸기 → 계속 재생, 새 소리로 바뀜
//  ③ 일시정지 중 줄 켜기 → 예전처럼(뒤에서 만들지 않음, 다시 누르면 새 소리로 이어서)
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwlive.cjs [접두어(기본 e8f58449 남도아리랑)]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || 'e8f58449', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); } catch (e) {} });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { for (const r of window.__st.tempoRows) if (!(r.bpm > 0)) r.bpm = 80; const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  const L = () => p.evaluate(() => window.__live());
  const playing = async () => { await p.waitForFunction(() => window.__st.playing && !/카운트|만드는/.test(document.getElementById('nowText').textContent) && window.__live().now >= 2, null, { timeout: 120000 }); };
  await p.evaluate(() => document.getElementById('playBtn').click());
  await playing(); await p.waitForTimeout(800);
  // ① 재생 중 줄 하나 끄기(빠른 줄 단추 — 대금)
  const a = await L();
  const off = await p.evaluate(() => { const bt = [...document.querySelectorAll('#quickGrid .qbtn')].find(x => /^대금/.test(x.textContent) && x.getAttribute('aria-pressed') === 'true'); if (!bt) return null; bt.click(); return bt.textContent; });
  ok('끌 줄(대금) 있음', !!off, String(off));
  await p.waitForTimeout(300);
  const b1 = await L(), txt = await p.evaluate(() => document.getElementById('nowText').textContent);
  ok('① 줄을 꺼도 계속 재생', b1.playing && b1.t > a.t, JSON.stringify({ t0: a.t, t1: b1.t }));
  ok('① 연주 글에 \'바꾸는 중…\'', /바꾸는 중/.test(txt), txt);
  ok('① 켠 줄 목록에서 빠짐(아직 옛 소리)', b1.ids.length === a.ids.length - 1 && b1.url === a.url, JSON.stringify({ ids: b1.ids.length, was: a.ids.length }));
  const offKey = a.ids.find(k => !b1.ids.includes(k));
  const t0 = Date.now();
  await p.waitForFunction(u => window.__live().url !== u && !window.__live().wait, a.url, { timeout: 90000 }).catch(() => {});
  const tSwap = ((Date.now() - t0) / 1000).toFixed(1); await p.waitForTimeout(500);   // 바꿔 끼운 뒤 연주 글은 다음 화면에서
  const c1 = await L(), txt2 = await p.evaluate(() => document.getElementById('nowText').textContent);
  ok('① 몇 초 뒤 새 소리로 바꿔 끼움', c1.url !== a.url && c1.src === c1.url, tSwap + '초');
  ok('① 바꾼 뒤에도 재생 중, 처음으로 안 돌아감', c1.playing && c1.now >= b1.now, JSON.stringify({ before: b1.now, after: c1.now }));
  ok('① 새 소리에는 끈 줄 음이 없음', !c1.lines.includes(offKey) && a.lines.includes(offKey), JSON.stringify({ offKey, lines: c1.lines.length }));
  ok('① \'바꾸는 중\' 사라짐', !/바꾸는 중/.test(txt2), txt2);
  // ② 재생 중 소리 크기 바꾸기
  await p.waitForTimeout(800);
  const k2 = c1.lines[0];
  await p.evaluate(k => { const i = document.getElementById('vol-' + k); i.value = '50'; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); }, k2);
  await p.waitForTimeout(300);
  const d1 = await L();
  ok('② 소리 크기를 바꿔도 계속 재생', d1.playing && d1.wait, JSON.stringify({ playing: d1.playing, wait: d1.wait }));
  await p.waitForFunction(u => window.__live().url !== u && !window.__live().wait, c1.url, { timeout: 90000 }).catch(() => {});
  const d2 = await L();
  ok('② 새 소리로 바꿔 끼움, 재생 중', d2.url !== c1.url && d2.playing && d2.now >= d1.now, JSON.stringify({ before: d1.now, after: d2.now }));
  // ③ 일시정지 중에는 예전처럼
  await p.evaluate(() => document.getElementById('playBtn').click()); await p.waitForTimeout(400);
  const e0 = await L();
  ok('③ 일시정지', !e0.playing);
  await p.evaluate(() => { const bt = [...document.querySelectorAll('#quickGrid .qbtn')].find(x => /^대금/.test(x.textContent)); bt.click(); });
  await p.waitForTimeout(1500);
  const e1 = await L();
  ok('③ 멈춘 채로 줄 켜기 — 재생 안 함, 바꾸는 중 아님', !e1.playing && !e1.wait && e1.ids.length === a.ids.length, JSON.stringify({ playing: e1.playing, wait: e1.wait, ids: e1.ids.length }));
  await p.evaluate(() => document.getElementById('playBtn').click());
  await p.waitForFunction(() => window.__st.playing && !/만드는/.test(document.getElementById('nowText').textContent), null, { timeout: 120000 }).catch(() => {});
  await p.waitForTimeout(800);
  const e2 = await L();
  ok('③ 다시 누르면 그 자리부터 새 소리(대금 다시 들어옴)', e2.playing && e2.lines.includes(offKey) && e2.now >= e0.now, JSON.stringify({ was: e0.now, now: e2.now }));
  ok('페이지 오류 없음', !errs.length, errs.join(' | '));
  console.log(fail ? `FAIL ${fail}` : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
