const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 441번: '2nd time only'·'1st time only'가 적힌 줄은 재생에서 도돌이의 그 차례에만 소리(달빛항해·월광·홀로아리랑), 연주모드 기준 소리는 그대로
// node test/pwtimeonly.cjs [접두어,…=모두] [html=dist/index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [only = '', html = 'dist/index.html'] = process.argv.slice(2), SM = __SWR + '/samples/';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
// 줄: [줄 번호(파트보는 p), 악기, 마디 처음, 끝, 1번째 소리?, 2번째 소리?] — 악보 그림을 보고 적음
const CASES = {
  '6a8c363c': ['달빛항해 총보', [[0, '소금', 1, 4, 0, 1], [1, '대금', 1, 4, 0, 1], [4, '해금', 1, 4, 0, 1], [8, '거문고', 1, 4, 0, 1], [9, '양금', 1, 4, 0, 1], [10, '장구', 1, 4, 1, 1], [2, '피리', 9, 12, 0, 1], [4, '해금', 9, 12, 0, 1], [5, '대아쟁', 9, 12, 0, 1], [9, '양금', 9, 12, 0, 1], [0, '소금', 9, 9, 1, 1], [0, '소금', 121, 128, 0, 1], [1, '대금', 121, 128, 0, 1], [2, '피리', 121, 128, 0, 1], [4, '해금', 121, 128, 1, 1], [1, '대금', 119, 120, 1, 1], [4, '해금', 5, 8, 1, null], [1, '대금', 91, 106, 1, 1]]],
  '5a5e4c8e': ['달빛항해 예전 총보(2nd Time)', [[0, '소금', 1, 4, 0, 1], [1, '대금', 1, 4, 0, 1], [4, '해금', 1, 4, 0, 1], [9, '거문고', 1, 4, 0, 1], [10, '양금', 1, 4, 0, 1], [4, '해금', 9, 12, 0, 1], [6, '대아쟁', 9, 12, 0, 1], [10, '양금', 9, 12, 0, 1], [2, '피리', 9, 12, 1, 1], [4, '해금', 121, 128, 1, 1]]],
  '2bc31eef': ['월광 총보', [[0, '소금', 16, 17, 0, 1], [1, '대금', 16, 17, 0, 1], [5, '해금', 16, 17, 1, 1], [1, '대금', 86, 93, 0, 1], [2, '피리', 86, 93, 0, 1], [0, '소금', 86, 93, 1, 1], [19, '대고', 86, 91, 1, 1], [19, '대고', 92, 93, 0, 1], [5, '해금', 138, 141, 0, 1], [1, '대금', 142, 148, 0, 1], [2, '피리', 143, 148, 0, 1], [4, '태평소', 142, 148, 1, 0], [8, '양금', 142, 148, 0, 1], [5, '해금', 142, 148, 1, 1], [4, '태평소', 179, 194, 0, 1], [8, '양금', 179, 194, 0, 1], [18, '심벌', 179, 194, 0, 1], [0, '소금', 179, 194, 1, 1]]],
  '440699f9': ['홀로아리랑 총보', [[2, '대금', 10, 25, 0, 1], [2, '대금', 26, 41, 1, 1], [2, '대금', 1, 9, 1, null]]],
  '52271c34': ['연변목가 총보', []],
  '047aeebe': ['월광 대금 파트보', [['p', '대금', 9, 10, 0, 1], ['p', '대금', 79, 86, 0, 1], ['p', '대금', 135, 141, 0, 1]]],
};
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  for (const pre of Object.keys(CASES)) {
    if (only && !only.split(',').includes(pre)) continue;
    const [nm, L] = CASES[pre]; console.log('== ' + nm);
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['microphone'] }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
    await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'mic' })); });
    await p.goto('file://' + path.resolve(html)); await p.waitForFunction(() => window.__appReady === 'ok');
    const t = '/tmp/pick-' + pre + '-to-' + process.pid + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); await p.setInputFiles('#pdfInput', t);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
    // 만든 소리의 음 표시(plan.marks)를 줄·마디·차례마다 셈
    const count = (which, rows) => p.evaluate(([which, rows]) => {
      const st = window.__st, pl = which === 'ref' ? window.__pf.PF.ref.plan : st.rendered.plan, B = pl.barTimes, c = {}, seen = {}, rest = [];
      B.forEach((b, i) => { const n = seen[b.idx] = (seen[b.idx] || 0) + 1, t1 = i + 1 < B.length ? B[i + 1].abs : Infinity; b._k = b.number + '/' + n; if (b.rest) rest.push(b._k); b._a = b.abs - 1e-4; b._b = t1 - 1e-4; });
      let j = 0; for (const m of pl.marks) { while (j + 1 < B.length && m.t >= B[j]._b) j++; const k = m.line + '|' + B[j]._k; c[k] = (c[k] || 0) + 1; }
      return { rows: rows.map(([l, , a, z]) => [1, 2].map(n => { let on = 0, s = 0; for (let x = a; x <= z; x++) { if (B.some(b => b._k === x + '/' + n)) on++; s += c[l + '|' + x + '/' + n] || 0; } return on ? s : null; })), rest };
    }, [which, rows]);
    await p.evaluate(() => { for (const r of window.__st.tempoRows) if (!(r.bpm > 0)) r.bpm = 80; });   // 빠르기 숫자가 없는 구간(월광)은 재생을 막으므로 채움
    const play = async () => { await p.evaluate(() => { document.getElementById('playBtn').click(); }); await p.waitForFunction(() => window.__st.rendered && !window.__st.dirty && window.__st.playing, null, { timeout: 200000 }); await p.evaluate(() => { document.getElementById('playBtn').click(); }); };
    await play(); let r = await count('play', L);
    L.forEach(([l, n, a, z, w1, w2], i) => { const [c1, c2] = r.rows[i], good = (c, w) => w == null ? true : c != null && (w ? c > 0 : c === 0); ok(good(c1, w1) && good(c2, w2), `${n} ${a}~${z}마디: 첫 번째 ${c1}음(${w1 ? '소리' : '쉼'}), 두 번째 ${c2}음${w2 == null ? '' : w2 ? '(소리)' : '(쉼)'}`); });
    if (pre === '047aeebe') ok(['79/1', '86/1'].every(k => r.rest.includes(k)) && !r.rest.includes('79/2'), '파트보만 열면 첫 번째 차례는 쉬는 마디로 셈(쉬는 마디 박 짚기)');
    // 442번: 차례마다 다른 셈여림·빠르기
    const lvl = (l, n, k) => p.evaluate(([l, n, k]) => { const pl = window.__st.rendered.plan, B = pl.barTimes; let c = 0, i = -1; B.forEach((b, j) => { if (b.number === n && ++c === k) i = j; }); if (i < 0) return null; const a = B[i].abs - 0.02, z = i + 1 < B.length ? B[i + 1].abs - 0.02 : Infinity, g = pl.notes.filter(x => x.line === l && x.t >= a && x.t < z).map(x => x.gain); return g.length ? g.reduce((q, w) => q + w, 0) / g.length : null; }, [String(l), n, k]);
    if (pre === '2bc31eef') for (const [l, nm] of [[0, '소금'], [5, '해금'], [9, '가야금 윗줄'], [10, '가야금 아랫줄'], [11, '거문고']]) {
      const a = await lvl(l, 86, 1), z = await lvl(l, 93, 1), a2 = await lvl(l, 86, 2), z2 = await lvl(l, 93, 2), nx = await lvl(l, 94, 1), R = x => x == null ? '-' : x.toFixed(2);
      ok(Math.abs(z / a - 1) < 0.1 && Math.abs(a2 / a - 1) < 0.1 && z2 / z > 1.1 && (nx == null || nx / z > 1.1), `${nm} 86~93마디: 첫 번째 ${R(a)}→${R(z)}(mf 그대로), 두 번째 ${R(a2)}→${R(z2)}(커져서 f), 94마디 ${R(nx)}`);
    }
    if (pre === '52271c34') { const d = await p.evaluate(() => { const B = window.__st.rendered.plan.barTimes, o = {}; B.forEach((b, i) => { if ([117, 118].includes(b.number)) (o[b.number] = o[b.number] || []).push(B[i + 1].abs - b.abs); }); return o; });
      ok(Math.abs(d[117][0] - d[117][1]) < 1e-6 && d[118][1] > d[118][0] * 1.05, `118마디는 두 번째에만 느려짐(${d[118].map(x => x.toFixed(2))}초), 117마디는 그대로(${d[117].map(x => x.toFixed(2))}초)`); }
    if (pre === '6a8c363c') {
      // MIDI: 트랙마다 첫 음(15/8 네 마디 = 15×240×4 = 14400틱)
      const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => document.getElementById('exportMidiBtn').click())]), mb = fs.readFileSync(await dl.path()), first = {};
      for (let q = 14; q < mb.length;) { const n = mb.readUInt32BE(q + 4), e = q + 8 + n; let x = q + 8, tk = 0, nm = '', st = 0; const vl = () => { let v = 0, c; do { c = mb[x++]; v = v * 128 + (c & 127); } while (c & 128); return v; };
        while (x < e) { tk += vl(); st = mb[x++]; if (st === 0xff) { const ty = mb[x++], l = vl(); if (ty === 3) nm = mb.toString('utf8', x, x + l); x += l; } else { if ((st & 0xf0) === 0x90 && first[nm] == null) first[nm] = tk; x += (st & 0xf0) === 0xc0 ? 1 : 2; } } q = e; }
      const f = k => first[Object.keys(first).find(n => n.includes(k))]; ok(f('해금') >= 14400 && f('소금') >= 14400 && f('장구') < 240, `MIDI도 해금 ${f('해금')}·소금 ${f('소금')}틱(다섯째 마디째)부터, 장구 ${f('장구')}틱부터`);
      // 범위를 도돌이 중간부터 골라도, 반복을 끄면 한 번 나올 때 소리
      await p.evaluate(() => { const s = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }; s('from', 3); s('to', 6); });
      await play(); r = await count('play', [[4, '', 3, 4], [10, '', 3, 4]]); ok(r.rows[0][0] === 0 && r.rows[0][1] > 0 && r.rows[1][0] > 0, `3~6마디만 재생해도 해금은 두 번째에만(${r.rows[0]})`);
      await p.evaluate(() => { const e = document.getElementById('optRepeat'); e.checked = false; e.dispatchEvent(new Event('change', { bubbles: true })); });
      await play(); r = await count('play', [[4, '', 3, 4]]); ok(r.rows[0][0] > 0 && r.rows[0][1] == null, `도돌이를 끄면 한 번이라 해금 소리가 남(${r.rows[0]})`);
      await p.evaluate(() => { const e = document.getElementById('optRepeat'); e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); });
      await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.ref && !window.__pf.PF.refBusy, null, { timeout: 200000 });
      r = await count('ref', [[4, '', 1, 4], [0, '', 121, 128]]); ok(r.rows.every(x => x[0] > 0 && x[0] === x[1]), `연주모드 기준 소리는 예전 그대로 두 번 다(${JSON.stringify(r.rows)})`);
    }
    ok(!errs.length, `화면 오류 ${errs.length}`); await ctx.close(); fs.unlinkSync(t);
  }
  await b.close(); console.log(bad ? `== 실패 ${bad}` : '== 모두 통과'); process.exit(bad ? 1 : 0);
})();
