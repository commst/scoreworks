const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 424번: 연주모드 '악기 소리가 들어오면 출발'(사용자 12-29) — 아래 막대 동그란 ▶ [시작]을 누르면 그 마디에서 기다렸다가
//        연주가 들어오면 출발. 그 앞의 방 소리·조율(A 440)·박수에는 출발하지 않음 · 출발하면 알아채는 데 걸린 만큼 앞으로(뒤로 안 감)
// node test/pwperform15.cjs [총보 접두어=9203ad49]   — 가짜 마이크: 방 소리 4초 · 조율 3초 · 방 소리 1초 · 박수 4초 · 방 소리 2초 · 앱이 만든 합주 소리 30초(14초부터)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49'] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, ctxo, pre, perf) {
  const ctx = await b.newContext({ ...ctxo }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); }, perf);
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(pre));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(300); };
const st = p => p.evaluate(() => { const P = window.__pf.PF, k = P.pos ? window.__pf.order()[P.pos.i] : null, b = document.getElementById('pfPlay');
  return { st: P.mst, n: P.mic ? P.mic.n : -1, i: P.pos ? P.pos.i + P.pos.f : 0, bar: k != null ? window.__st.bars[k].number : 0, k: b.dataset.k, lab: b.textContent.trim() }; });
// 가짜 마이크 소리 만들기(16비트, 앱 소리와 같은 표본율·채널)
function mkWav(B, M, withMusic) {
  const buf = Buffer.from(B.b64, 'base64'); let o = 12, fmt = null, data = null;
  while (o < buf.length - 8) { const id = buf.toString('ascii', o, o + 4), n = buf.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(o + 10), sr: buf.readUInt32LE(o + 12) }; if (id === 'data') { data = buf.subarray(o + 8, o + 8 + n); break; } o += 8 + n + (n & 1); }
  const { ch, sr } = fmt, mus = new Float32Array(30 * sr); let rms = 0, cnt = 0;
  for (let i = 0; i < mus.length && (i * ch + ch - 1) * 2 < data.length; i++) { let v = 0; for (let c = 0; c < ch; c++) v += data.readInt16LE((i * ch + c) * 2); mus[i] = v / ch / 32768; if (mus[i]) { rms += mus[i] * mus[i]; cnt++; } }
  rms = Math.sqrt(rms / Math.max(1, cnt)); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
  const y = new Float32Array((M + (withMusic ? 30 : 16)) * sr), nA = rms * 10 ** (-45 / 20) * 1.7;
  for (let i = 0; i < y.length; i++) y[i] = rnd() * nA;
  for (let i = 4 * sr; i < 7 * sr; i++) { const t = i / sr, env = Math.min(1, (t - 4) * 8, (7 - t) * 8); y[i] += env * rms * 1.4 * (Math.sin(2 * Math.PI * 440 * t) + 0.4 * Math.sin(2 * Math.PI * 880 * t) + 0.2 * Math.sin(2 * Math.PI * 1320 * t)); }   // 조율 A
  for (let t0 = 8; t0 < 12; t0 += 0.06 + 0.05 * Math.abs(rnd())) { const a = rms * (1.5 + Math.abs(rnd())), s0 = Math.round(t0 * sr); for (let j = 0; j < 0.05 * sr; j++) if (s0 + j < y.length) y[s0 + j] += a * rnd() * Math.exp(-j / (0.008 * sr)); }   // 박수
  if (withMusic) for (let i = 0; i < mus.length; i++) y[M * sr + i] += mus[i];
  const body = Buffer.alloc(y.length * 2 * ch); for (let i = 0; i < y.length; i++) { const v = Math.max(-32767, Math.min(32767, Math.round(y[i] * 32767))); for (let c = 0; c < ch; c++) body.writeInt16LE(v, (i * ch + c) * 2); }
  const fb = ch * 2, hd = Buffer.alloc(44); hd.write('RIFF', 0); hd.writeUInt32LE(36 + body.length, 4); hd.write('WAVEfmt ', 8); hd.writeUInt32LE(16, 16); hd.writeUInt16LE(1, 20); hd.writeUInt16LE(ch, 22); hd.writeUInt32LE(sr, 24); hd.writeUInt32LE(sr * fb, 28); hd.writeUInt16LE(fb, 32); hd.writeUInt16LE(16, 34); hd.write('data', 36); hd.writeUInt32LE(body.length, 40);
  const f = `/tmp/pf-onset-${withMusic ? 'm' : 'n'}.wav`; fs.writeFileSync(f, Buffer.concat([hd, body])); return f;
}
async function run(B, withMusic) {
  const M = 14, wav = mkWav(B, M, withMusic);
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav + '%noloop'] });
  const p = await open(b, { viewport: { width: 1280, height: 800 }, permissions: ['microphone'] }, preS, { v: 2, src: 'hand' });
  await enter(p); await p.evaluate(() => window.__pf.ensureRef());
  await p.evaluate(() => document.querySelector('#pfSrc button[data-src="mic"]').click());
  await p.waitForFunction(() => window.__pf.PF.mst === 'tap' && window.__pf.PF.mic, null, { timeout: 60000 }).catch(() => {});
  let s = await st(p); ok(s.st === 'tap' && s.k === 'start' && /시작/.test(s.lab), `시작할 마디 안내 · 아래 막대 동그란 ▶ [시작](${s.st}, ${s.k} '${s.lab}')`);
  await p.click('#pfPlay'); await p.waitForTimeout(150); s = await st(p);
  const t0 = s.n * 0.05; ok(s.st === 'wait' && s.k === 'now' && /바로 출발/.test(s.lab) && s.bar === 1, `▶ → 1마디에서 악기 소리를 기다림 · 단추 = [바로 출발](${s.st}, ${s.bar}마디, 마이크 ${t0.toFixed(1)}초)`);
  ok(t0 < 4, `조율 소리 전에 눌렀음(마이크 ${t0.toFixed(1)}초)`);
  const log = []; let go = null;
  for (let k = 0; k < (withMusic ? 110 : 70); k++) { await p.waitForTimeout(250); s = await st(p); log.push(s); if (go == null && s.st !== 'wait') go = s; }
  const pre = log.filter(x => x.n * 0.05 < M - 0.2);
  ok(pre.length > 10 && pre.every(x => x.st === 'wait' && x.i === 0), `방 소리·조율·박수 동안은 출발하지 않음(${pre.length}번 봄, 상태 ${[...new Set(pre.map(x => x.st))]})`);
  if (!withMusic) { ok(go == null && log[log.length - 1].st === 'wait', `연주가 없으면 끝까지 기다림(${log[log.length - 1].st})`); }
  else {
    const tg = go ? go.n * 0.05 : null; ok(go && tg >= M && tg <= M + 4.5, `연주가 들어오면(${M}초) 출발(${tg && tg.toFixed(1)}초, ${go && go.st})`);
    const last = log[log.length - 1], tl = last.n * 0.05 - M; const want = await p.evaluate(t => { const pl = window.__pf.PF.ref.plan, bt = pl.barTimes; let i = 0; while (i + 1 < bt.length && bt[i + 1].abs <= t) i++; return i + (t - bt[i].abs) / ((bt[i + 1] ? bt[i + 1].abs : pl.total) - bt[i].abs); }, tl);
    ok(Math.abs(last.i - want) < 1, `출발 뒤 자리 맞음(연주 ${tl.toFixed(1)}초: 마커 ${last.i.toFixed(2)}칸, 실제 ${want.toFixed(2)}칸)`);
    const after = log.filter(x => go && x.n >= go.n), backs = after.filter((x, i) => i && x.i < after[i - 1].i - 1e-6).length;
    ok(backs === 0, `출발 뒤 마커가 뒤로 가지 않음(${backs}번)`);
    ok(after.every(x => x.k === 'hold' || x.st === 'pause'), `따라가는 동안 동그란 단추 = [멈춤](${[...new Set(after.map(x => x.k))]})`);
    console.log(log.filter((x, i) => i % 8 === 0).map(x => `${(x.n * 0.05).toFixed(1)}s ${x.st} ${x.i.toFixed(2)}`).join(' | '));
  }
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b.close();
}
(async () => {
  const b1 = await chromium.launch();
  const p = await open(b1, { viewport: { width: 1280, height: 800 } }, preS, { v: 2, src: 'hand' });
  const B = await p.evaluate(() => window.__pf.build()); await b1.close();
  console.log('── 방 소리·조율·박수 뒤 연주'); await run(B, true);
  console.log('── 방 소리·조율·박수만'); await run(B, false);
  console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
