const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리
// 451번: 빠른 무작위 편집 — 화면을 누르지 않고 편집 함수를 바로 불러(200번에 약 40초) 고칠 때마다 확인
//   그대로 다시 쓴 마디 = 같음 / 음수 박·마디 넘침(경고 없이)·붙임줄 조각 합 / 한 번 고침 = 되돌리기 한 칸 / 되돌리면 원래대로 / 저장된 것을 다시 입혀도 같음 / MusicXML 마디 길이
// NODE_PATH=$NPM_TOOLS/node_modules node test/fuzz451.cjs [접두어] [씨앗] [횟수]
const { chromium } = require((process.env.NPM_TOOLS || '/opt/npm-tools') + '/node_modules/playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const pre = process.argv[2] || '348383a3', seed = +(process.argv[3] || 1), N = +(process.argv[4] || 200);
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fz451-')), SM = __SWR + '/samples/', VRV = __SWR + '/work/vrv/node_modules/verovio/dist/';
  // 앱은 모듈 스크립트라 안쪽 함수가 밖에서 안 보임 — 시험 고리 하나를 더 넣은 사본으로 엶
  const src = fs.readFileSync(process.env.HTML || path.join(__dirname, '../dist/index.html'), 'utf8'), at = src.indexOf('window.__ed = { select:'), HT = path.join(dir, 'index.html');
  if (at < 0) throw new Error('시험 고리 자리를 못 찾음'); fs.writeFileSync(HT, src.slice(0, at) + 'window.__x = s => eval(s);\n' + src.slice(at));
  const pdf = path.join(dir, 'pick-' + pre + '.pdf'); fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), pdf);
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); localStorage.setItem('hapju-tips-test', '1'); window.__noPre = 1; window.__pfNoFs = 1; localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'hand' })); } catch (e) {} });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'), contentType: 'text/javascript' }));
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => r.fulfill({ path: VRV + r.request().url().split('/dist/')[1], contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.goto('file://' + HT); await p.waitForTimeout(600); await p.setInputFiles('#pdfInput', pdf);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 150000 }); await p.waitForTimeout(500);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); document.getElementById('svEdit').click(); });
  await p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars; }, null, { timeout: 180000 });
  const r = await p.evaluate(s => window.__x(s), `(async () => {
  let s = ${seed}; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }, ri = n => Math.floor(rnd() * n), out = [];
  const keys = REC.partKeys.flat().filter(k => state.lineRes[k]), bars = k => state.lineRes[k].bars;
  const sum = e => [e.voice, String(e.t), String(e.dur), e.sus ? String(e.sus) : '', (e.midis || []).join(), e.pos == null ? '' : e.pos, e.tie ? 'T' : '', e.grace || 0, e.roll ? 'R' + String(e.rollDur || '') : '', e.susX ? 'X' + String(e.susX) : '', (e.pcs || []).map(String).join('+'), e.pizz || '', e.gliss ? 'G' + e.gliss.endW : '', arOf(e), !!e.slS, !!e.slE, e.edMemo || '', e.gu || '', e.pzEd || '', e.psEd || ''].join(' ');
  const snapL = k => bars(k).map(b => String(b.barLen) + '#' + b.events.map(sum).sort().join('|') + '#' + (b.events.find(e => e.kf != null) || {}).kf);
  const snap = () => JSON.stringify(keys.map(snapL)), lines = () => JSON.stringify(editsFor(state.score.fp).lines);
  const diff = (a, c) => { a = JSON.parse(a); c = JSON.parse(c); for (let i = 0; i < a.length; i++) for (let j = 0; j < a[i].length; j++) if (a[i][j] !== c[i][j]) return keys[i] + ' k' + j + '\\n     < ' + a[i][j] + '\\n     > ' + c[i][j]; return 'same'; };
  const rep = (t, d) => { if (out.length < 14) out.push(t + ' ' + (d || '')); };
  // ① 그대로 다시 쓰기 = 같음 (모든 마디)
  { const a = snap(), xa = buildMusicXml().replace(/<encoding-date>.*/, '').replace(/<note print-object="no"><rest/g, '<note><rest').split('<measure '); let n = 0;
    for (const k of keys) for (let bi = 0; bi < bars(k).length; bi++) if (bars(k)[bi].events.length) { ED.batch = ++undoSeq; rewriteBar(k, bi, it => it); n++; } ED.batch = 0; reapplyEdits();
    const c = snap(); if (a !== c) { const A = JSON.parse(a), C = JSON.parse(c); let q = 0; for (let i = 0; i < A.length; i++) for (let j = 0; j < A[i].length; j++) if (A[i][j] !== C[i][j]) { if (q++ < 6) rep('IDENT', keys[i] + ' k' + j + '\\n     < ' + A[i][j] + '\\n     > ' + C[i][j]); } rep('IDENT-N', q + '/' + n); }
    const xc = buildMusicXml().replace(/<encoding-date>.*/, '').replace(/<note print-object="no"><rest/g, '<note><rest').split('<measure '); let q = 0; for (let i = 0; i < xa.length; i++) if (xa[i] !== xc[i]) { if (q++ < 3) { const A = xa[i].split('\\n'), B = (xc[i] || '').split('\\n'); let j = 0; while (A[j] === B[j] && j < A.length) j++; rep('IDENT-XML', i + ' ' + xa[i].slice(0, 14) + ': ' + A.slice(j, j + 1).join(' ').slice(0, 260) + '  ||  ' + B.slice(j, j + 1).join(' ').slice(0, 260)); } } if (q) rep('IDENT-XML-N', q);
    undoStack.length = 0; editStore.set(state.score.fp, { lines: {} }); saveEdits(state.score); reapplyEdits(); undoStack.length = 0; if (snap() !== a) rep('RESET', diff(a, snap())); }
  // ② 무작위
  const D = ['1/16', '1/8', '3/16', '1/4', '3/8', '1/2', '3/4', '1/12'];
  const pickAny = () => { for (let q = 0; q < 50; q++) { const k = keys[ri(keys.length)], bi = ri(bars(k).length), b = bars(k)[bi]; if (!b.events.length) continue; const e = b.events[ri(b.events.length)], li = REC.partKeys.findIndex(a => a.includes(k)), st = REC.partKeys[li].indexOf(k), tl = tieList(b, e.voice).indexOf(e), nl = noteList(b, e.voice).indexOf(e); if (tl < 0 && nl < 0) continue; const kk = state.bars.findIndex((_, i) => kbBarIdx(k, i) === bi); edSelect('n' + li + '_' + st + '_' + kk + '_' + e.voice + (tl >= 0 ? 'T' + tl : nl)); if (edCtx()) return true; } return false; };
  const ops = {
    pitch: () => edPitch(ri(2) ? 1 : -1), pitch1: () => { const c = edCtx(); if (c.ce.midis) edPitch(1, ri(c.ce.midis.length)); }, dur: () => edDur(D[ri(D.length)]), dot: () => edDot(), del: () => palDelete(), tie: () => edTie(!!ri(2)), revert: () => edPatch(null), nat: () => palNatural(),
    voice: () => { const c = edCtx(); if (!c.s.tie) palVoice(); },
    ins: () => { const c = edCtx(), perc = kbIsPerc(c.key), bi = c.bi, L = c.cb.barLen, t = F(ri(16), 16); if (t.lt(L)) opInsert(c.key, bi, ri(3) ? 'R' : 'L', t, parseFr(D[ri(D.length)]), perc ? { p: ri(3) } : { m: 55 + ri(20), dia: 30 + ri(12) }, !!ri(2)); },
    move: () => { const c = edCtx(); if (c.s.tie) return; const kk = Math.min(state.bars.length - 1, Math.max(0, c.k + ri(3) - 1)), bi = kbBarIdx(c.key, kk); if (bi < 0) return; const t = F(ri(12), 16); if (t.lt(bars(c.key)[bi].barLen)) edMoveNote(c, { k: kk, bi, key: c.key, t, perc: kbIsPerc(c.key) }, c.ce.midis); },
    rngdel: () => { rng(); if (ED.rng) rngClear(); }, copy: () => { rng(); clipCopy(false); }, cut: () => { rng(); clipCopy(true); }, paste: () => { if (ED.clip && ED.clip.perc === kbIsPerc(edCtx().key)) clipPaste(); }, copy1: () => clipCopy(false),
    dyn: () => { if (ri(2)) rng(); dynAdd(['p', 'f', 'ff'][ri(3)]); }, dynx: () => dynDelete(), art: () => artToggle(['a', 's'][ri(2)]), ts: () => metaSet('ts', [null, '3/4', '4/4', '5/8'][ri(4)]), ks: () => metaSet('ks', [null, 2, -3, 0][ri(4)]), clr: () => { const c = edCtx(); clearLineBar(c.key, c.bi); },
  };
  const rng = () => { const c = edCtx(), kk = Math.min(state.bars.length - 1, c.k + ri(3)), bi = kbBarIdx(c.key, kk); if (bi < 0) return; const b = bars(c.key)[bi]; ED.rng = { key: c.key, a: { k: c.k, t: c.ce.t }, b: { k: kk, t: kk === c.k ? evEnd(c.ce) : b.barLen } }; };
  const names = Object.keys(ops), cnt = {};
  for (let i = 0; i < ${N}; i++) {
    if (!pickAny()) break; const nm = names[ri(names.length)], a = snap(), la = lines(), u = undoCount(), sel = ED.sel.id; undoStack.length > 90 && (undoStack.length = 0); const u0 = undoCount();
    try { ops[nm](); } catch (e) { rep('THROW', i + ' ' + nm + ' ' + sel + ' ' + e.message + ' ' + (e.stack || '').split('\\n')[1]); undoStack.length = u0; continue; }
    const c = snap(), lc = lines(), u1 = undoCount(); if (lc !== la) cnt[nm] = (cnt[nm] || 0) + 1;
    if ((lc !== la) !== (u1 === u0 + 1) || u1 > u0 + 1) rep('UNDO-N', i + ' ' + nm + ' ' + sel + ' lines ' + (lc !== la) + ' undo ' + u0 + '→' + u1);
    if (c !== a && lc === la) rep('CHG-NOEDIT', i + ' ' + nm + ' ' + diff(a, c));
    for (const k of keys) for (let bi = 0; bi < bars(k).length; bi++) { const bb = bars(k)[bi]; if (!bb.edited) continue; for (const e of bb.events) { if (e.t.lt(ZERO) || !e.dur.gt(ZERO)) rep('NEG', i + ' ' + nm + ' ' + sel + ' ' + k + bi + ' ' + sum(e)); if (evEnd(e).gt(bb.barLen) && !(bb.warnings || []).some(w => /넘음|김/.test(w))) rep('OVER', i + ' ' + nm + ' ' + sel + ' ' + k + bi + ' L' + bb.barLen + ' ' + sum(e)); if (e.pcs && !e.pcs.reduce((q, w) => q.add(w), ZERO).eq(e.sus || e.dur)) rep('PCS', i + ' ' + nm + ' ' + sel + ' ' + sum(e)); } }
    if (lc !== la) { undoEdit(); const d = snap(); if (d !== a) rep('UNDO', i + ' ' + nm + ' ' + sel + ' ' + diff(a, d)); if (lines() !== la) rep('UNDO-L', i + ' ' + nm); if (ri(5)) { editStore.set(state.score.fp, JSON.parse('{"lines":' + lc + '}')); saveEdits(state.score); reapplyEdits(); const f = snap(); if (f !== c) rep('REAPPLY', i + ' ' + nm + ' ' + sel + ' ' + diff(c, f)); } }
    if (i % 25 === 24) { const xs = buildMusicXml(); const doc = new DOMParser().parseFromString(xs, 'text/xml'); if (doc.querySelector('parsererror')) rep('XMLPARSE', i);
      for (const P of doc.querySelectorAll('part')) { let div = 1, ts = null; for (const m of P.querySelectorAll('measure')) { const d = m.querySelector('divisions'); if (d) div = +d.textContent; const tb = m.querySelector('time beats'); if (tb) ts = +tb.textContent.split('+').reduce((q, w) => +q + +w, 0) / +m.querySelector('time beat-type').textContent * 4; let pos = 0, mx = 0; for (const n of m.children) { const dd = +(n.querySelector('duration') || {}).textContent || 0; if (n.tagName === 'note') { if (!n.querySelector('chord') && !n.querySelector('grace')) pos += dd; } else if (n.tagName === 'backup') pos -= dd; else if (n.tagName === 'forward') pos += dd; if (pos < -0.01) rep('XMLNEG', i + ' m' + m.getAttribute('number')); mx = Math.max(mx, pos); } if (Math.abs(mx / div - ts) > 1e-6 && m.getAttribute('implicit') !== 'yes') { const k = +m.getAttribute('number'); const kk = state.bars.findIndex(b => b.number === k); const w = keys.some(q => (bars(q)[kbBarIdx(q, kk)] || { warnings: [] }).warnings.length); if (!w) rep('XMLLEN', i + ' m' + k + ' ' + mx / div + ' vs ' + ts); } } } }
  }
  return { out, cnt, lost: state.lineRes[keys[0]].edMiss };
 })()`);
  for (const o of r.out) console.log('FAIL ' + o);
  if (errs.length) console.log('FAIL 페이지 오류 ' + errs.slice(0, 4).join(' | '));
  const bad = r.out.length + errs.length; console.log(`${pre} 씨앗 ${seed}: 고친 횟수 ${Object.values(r.cnt).reduce((q, w) => q + w, 0)} — ${bad ? 'FAIL ' + bad : 'ALL OK'}`);
  await b.close(); fs.rmSync(dir, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL 멈춤 ' + (e.stack || e)); process.exit(1); });
