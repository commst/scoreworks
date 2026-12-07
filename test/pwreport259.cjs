const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 259번 시험(외부 점검 aside 2차 보고서): ① 곡 제목 — 월광 표지의 큰 한자 '月光'(위촉 문구 아님), 달빛항해는 글꼴이 깨진 제목 대신 파일 이름 '달빛항해'
// ② 프론티어 총보 악기 이름 '장구 / 북'·'꽹과리 / 징'·'대고' ③ 달빛항해 장구 꾸밈음이 MusicXML에 들어감 ④ 월광 134마디 rit.가 하나
// ⑤ 읽는 동안 위 막대에 '악보를 읽는 중…' ⑥ 월광 요약 '마디 192 (8~205번)'
// NODE_PATH=/opt/npm-tools/node_modules node test/pwreport259.cjs
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html'), SM = __SWR + '/samples/';
const file = (pre, name) => ({ name, mimeType: 'application/pdf', buffer: fs.readFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre))) });   // 한글 파일 이름 그대로 올림
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr)/, r => r.abort());
  await p.goto(HTML); await p.waitForTimeout(800);
  const load = async (pre, name) => {
    let seenReading = false;
    const watch = setInterval(async () => { try { if (/읽는 중/.test(await p.textContent('#tbSongName'))) seenReading = true; } catch (e) {} }, 100);
    await p.setInputFiles('#pdfInput', file(pre, name));
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 240000 });
    clearInterval(watch); await p.waitForTimeout(800);
    await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
    return seenReading;
  };
  // 월광
  const r1 = await load('2bc31eef', '월광-스코어.pdf');
  ok('⑤ 읽는 동안 위 막대 "악보를 읽는 중…"', r1);
  ok('① 월광 제목 = 月光', (await p.textContent('#tbSongName')) === '月光', await p.textContent('#tbSongName'));
  const sum = await p.evaluate(() => [...document.querySelectorAll('#summary span')].map(s => s.textContent).join(' | '));
  ok('⑥ 요약 마디 칸 수와 번호 범위', /마디 192 \(8~205번\)/.test(sum), sum.slice(0, 60));
  const rit = await p.evaluate(() => window.__st.tempoChanges.filter(c => c.kind === 'rit' && c.bar === 134).map(c => c.len));
  ok('④ 134마디 rit. 하나', rit.length === 1, JSON.stringify(rit));
  // 달빛항해
  await load('6a8c363c', '달빛항해(Score).pdf');
  ok('① 달빛항해 제목 = 달빛항해(글꼴이 깨진 제목 대신 파일 이름)', (await p.textContent('#tbSongName')) === '달빛항해', await p.textContent('#tbSongName'));
  // ③ 장구 꾸밈음 MusicXML
  await p.evaluate(() => { const o = [...document.querySelectorAll('#lineList .lcard')]; for (const c of o) { const n = c.querySelector('.lname'); if (n && /장구/.test(n.textContent) && c.classList.contains('off')) c.querySelector('.lsw').click(); } });
  await p.waitForTimeout(1500);
  if (await p.evaluate(() => document.body.classList.contains('side-off'))) await p.click('#sideTgl');
  await p.click('#tab-save'); await p.waitForTimeout(300);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('#exportXmlBtn')]);
  const xml = fs.readFileSync(await dl.path(), 'utf8');
  const parts = [...xml.matchAll(/<score-part id="(P\d+)">[\s\S]*?<part-name[^>]*>([^<]*)</g)].map(m => [m[1], m[2]]);
  const jk = parts.find(x => /장구/.test(x[1]));
  const body = jk ? (xml.match(new RegExp(`<part id="${jk[0]}">([\\s\\S]*?)</part>`)) || [])[1] || '' : '';
  const ng = (body.match(/<grace/g) || []).length;
  ok('③ 장구 꾸밈음이 MusicXML에', ng >= 40, 'grace ' + ng);
  ok('  내보낼 파일 이름의 바탕(곡 제목) = 달빛항해', (await p.evaluate(() => window.__st.title)) === '달빛항해');   // file:// 시험에서는 내려받은 이름이 'download'로 와서 제목으로 확인
  await p.keyboard.press('Escape').catch(() => {});
  // 프론티어 악기 이름
  await load('363ca361', '프론티어 총보.pdf');
  const names = await p.$$eval('#lineList .lname', es => es.map(e => e.textContent.trim()));
  ok('② 프론티어 악기 이름', ['장구 / 북', '꽹과리 / 징', '대고'].every(n => names.includes(n)), names.slice(-4).join(', '));
  ok('페이지 오류 0', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close();
  console.log(fail ? `FAILED ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
