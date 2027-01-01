const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 457번 시험(도돌이 안의 코다): 아름다운나라 총보 48·70마디 — 연주 순서 칸·실제 재생이 47 → 70으로 넘어가는지·MusicXML로 내보내 다시 열어도 같은 순서인지(기호는 48마디 앞, 글자 없이)
// node test/pw457.cjs [html=dist/index.html] [화면 그림을 둘 폴더]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = process.argv[2] || 'dist/index.html', SM = __SWR + '/samples/';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  // 앱 안 함수를 바로 부르려고 시험용 사본에만 창구(__ev)를 하나 냄
  let h = fs.readFileSync(HTML, 'utf8'); const at = h.indexOf('window.SWS = SWS;'), F = `/tmp/pw457-${process.pid}.html`; if (at < 0) throw new Error('window.SWS 자리를 못 찾음'); fs.writeFileSync(F, h.slice(0, at) + 'window.__ev = s => eval(s); ' + h.slice(at));
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/**', r => { const f = __SWR + '/work/vrv/node_modules/verovio/' + r.request().url().split(/verovio@[^/]+\//)[1]; fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'text/javascript' }) : r.abort(); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(() => { window.__noPre = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-tips-edit', '1'); });
  await p.goto('file://' + F); await p.waitForFunction(() => window.__appReady === 'ok');
  const ev = s => p.evaluate(s => window.__ev(s), s), wait = ms => p.waitForTimeout(ms);
  const load = async pre => { const t = `/tmp/pick-457-${process.pid}.pdf`; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); await p.evaluate(() => { document.getElementById('fileInfo').textContent = ''; }); await p.setInputFiles('#pdfInput', t); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !window.__ev('loadingNew'), null, { timeout: 90000 }); await wait(300); };
  const st = () => ev(`({ pl: state.playing && !audio.paused, n: lastNow, from: +$('from').value, to: +$('to').value, now: $('nowText').textContent, fill: $('trackFill').style.width, msg: $('msg').textContent, wait: LIVE.wait, res: resumeAt && resumeAt.n })`);
  const go = async n => { await p.waitForFunction(() => window.__ev('state.playing && !audio.paused && audio.currentTime > .05 && !building && !swapping && lastNow != null'), null, { timeout: 25000 }); await wait(250); return st(); };
  const setSel = (id, v) => ev(`(() => { const e = $('${id}'); if (e.type === 'checkbox') e.checked = ${JSON.stringify(v)}; else e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); })()`);

  const WANT = '1-69, 34-47, 70-118', OUT = process.argv[3];
  await load('1aeefe07');
  ok(await ev(`$('orderText').value`) === WANT, '총보 연주 순서 ' + await ev(`$('orderText').value`));
  // 실제 재생: 두 번째 46마디쯤부터 지나가는 마디를 적음
  await setSel('optCount', false); await ev(`void playFromBar(34)`); await go();
  const seen = await p.evaluate(async () => { const ev = window.__ev, out = []; await ev('seekBar(47, 1)'); const t0 = performance.now(); let prev = null; while (performance.now() - t0 < 9000) { const n = ev('lastNow'); if (n !== prev) { out.push(n); prev = n; } if (out.length > 2 && n >= 71) break; await new Promise(r => setTimeout(r, 30)); } return out; });
  const k = seen.lastIndexOf(47); ok(k >= 0 && seen[k + 1] === 70 && seen[k + 2] === 71, '두 번째에는 47 → 70 → 71마디로 넘어감: ' + seen.join(' → ')); await ev('stop()');
  // MusicXML: 48마디 맨 앞에 기호만, 다시 열면 같은 순서
  const xml = await ev('buildMusicXml()'), X = typeof xml === 'string' ? xml : xml.xml, bar = n => { const a = X.indexOf(`<measure number="${n}"`); return X.slice(a, X.indexOf('</measure>', a)); };
  const b48 = bar(48), c = b48.indexOf('<coda/>'); ok(c > 0 && c < b48.indexOf('<note') && /tocoda=/.test(b48) && !/To Coda/.test(b48), 'MusicXML 48마디: 코다 기호가 첫 음 앞, 글자 없음'); ok(/<coda\/>/.test(bar(70)) && /<sound coda=/.test(bar(70)), 'MusicXML 70마디: 코다');
  const xf = `/tmp/pick-457-${process.pid}.musicxml`; fs.writeFileSync(xf, X); await p.evaluate(() => { document.getElementById('fileInfo').textContent = ''; }); await p.setInputFiles('#pdfInput', xf); await p.waitForFunction(() => /읽었습니다|MusicXML/.test(document.getElementById('fileInfo').textContent), null, { timeout: 60000 }); await wait(1200);
  ok(await ev(`$('orderText').value`) === WANT, 'MusicXML을 다시 열어도 같은 순서 ' + await ev(`$('orderText').value`));
  // 파트보만 연 때도
  await load('0864d10f'); ok(await ev(`$('orderText').value`) === WANT, '대금 파트보 연주 순서 ' + await ev(`$('orderText').value`));
  // 꾸밈음 빗금(Opus Special 222)을 코다로 읽지 않음
  await load('5572839c'); ok(!(await ev(`state.bars.some(b => b.toCoda || b.codaStart)`)), '프론티어 모듬북: 코다 없음');
  ok(!errs.length, '앱 오류 없음 ' + errs.slice(0, 2).join(' | '));
  await b.close(); fs.unlinkSync(F); console.log(bad ? `${bad}개 실패` : '모두 통과'); process.exit(bad ? 1 : 0);
})();
