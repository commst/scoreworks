const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리
// 451번 시험: 편집·되돌리기 깊은 점검에서 고친 것들
// NODE_PATH=$NPM_TOOLS/node_modules node test/pw451.cjs [1~4] — 1 되돌리기·다시 쓰기·붙임줄(프론티어 해금) / 2 범위·복사·자판(프론티어 해금) / 3 꾸밈음 복사·메모·필기(미락흘 대금) / 4 MusicXML % 마디(미락흘 장구). 번호가 없으면 모두(함께 돌림)
const { chromium } = require((process.env.NPM_TOOLS || '/opt/npm-tools') + '/node_modules/playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const part = process.argv[2];
if (!part) {   // 갈래마다 따로 — 함께 돌려 짧게
  const { spawn } = require('child_process'); let bad = 0, left = 4;
  for (const n of ['1', '2', '3', '4']) { const c = spawn(process.execPath, [__filename, n], { env: process.env }); let o = ''; c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', r => { process.stdout.write(`[${n}]\n` + o); if (r) bad++; if (!--left) { console.log(bad ? 'FAIL 갈래 ' + bad : 'ALL OK (4갈래)'); process.exit(bad ? 1 : 0); } }); }
} else (async () => {
  let fail = 0; const ok = (n, c, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c || x == null ? '' : ' — ' + String(x).slice(0, 400))); if (!c) fail++; };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pw451-')), SM = __SWR + '/samples/', VRV = __SWR + '/work/vrv/node_modules/verovio/dist/';
  // 앱은 모듈 스크립트라 안쪽 함수가 밖에서 안 보임 — 시험 고리 하나를 더 넣은 사본으로 엶
  const src = fs.readFileSync(process.env.HTML || path.join(__dirname, '../dist/index.html'), 'utf8'), at = src.indexOf('window.__ed = { select:'), HT = path.join(dir, 'index.html');
  if (at < 0) throw new Error('시험 고리 자리를 못 찾음'); fs.writeFileSync(HT, src.slice(0, at) + 'window.__x = s => eval(s);\n' + src.slice(at));
  const pre = { 1: '348383a3', 2: '348383a3', 3: 'ccb5bf3e', 4: '22dd0425' }[part], pdf = path.join(dir, 'pick-' + pre + '.pdf'); fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), pdf);
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); localStorage.setItem('hapju-tips-test', '1'); window.__noPre = 1; window.__pfNoFs = 1; localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'hand' })); } catch (e) {} });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'), contentType: 'text/javascript' }));
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => r.fulfill({ path: VRV + r.request().url().split('/dist/')[1], contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.goto('file://' + HT); await p.waitForTimeout(600); await p.setInputFiles('#pdfInput', pdf);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 150000 }); await p.waitForTimeout(500);
  const x = s => p.evaluate(s => window.__x(s), s), J = async s => JSON.stringify(await x(s));
  const recReady = () => p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars; }, null, { timeout: 120000 });
  await x(`(() => { const m = $('msg'); if (m && !m.hidden) m.click(); window.K = Object.keys(state.lineRes)[0]; const bars = () => state.lineRes[K].bars; window.E1 = e => e.t.add(e.sus || e.dur); window.UC = () => typeof undoCount === 'function' ? undoCount() : undoStack.length;
    window.evs = k => bars()[k].events.map(e => [e.voice, String(e.t), String(e.dur), (e.midis || []).join(','), e.tie ? 'T' : ''].join(' ')).sort();
    window.pick = (k, i) => { const e = bars()[k].events[i || 0], id = edIdAt(K, k, e.voice, e.t); edSelect(id); return id; };
    window.pickTie = k => { const e = bars()[k].events.find(e => e.tie), n = tieList(bars()[k], e.voice).indexOf(e); edIdAt(K, k, 'R', F(0)); edSelect('n0_0_' + k + '_' + e.voice + 'T' + n); };
    window.lines = () => JSON.stringify(editsFor(state.score.fp).lines); window.cell = k => (editsFor(state.score.fp).lines[K] || {})[k] || {};
    window.reset = () => { undoStack.length = 0; editStore.set(state.score.fp, { lines: {} }); saveEdits(state.score); edSelect(null); ED.rng = null; ED.clip = null; reapplyEdits(); undoStack.length = 0; };
    window.xml = k => { const m = buildMusicXml().split('<measure ')[k + 1]; return m; }; })()`);
  const X = s => x(s), W = (f, ...a) => p.evaluate(([f, a]) => window[f](...a), [f, a]), msg = () => p.evaluate(() => { const m = document.getElementById('msg'); return m && !m.hidden ? m.textContent : ''; });
  const edit = async () => { await x(`svEditing || $('svEdit').click()`); await recReady(); };

  if (part === '1') {
    await edit(); const k = 21;   // 22마디: 3/4 + 1/2 붙임줄 화음
    // ① 되돌리기 칸
    await X(`for (let i = 0; i < 100; i++) undoStack.push({ fp: state.score.fp, snap: JSON.stringify({ lines: {} }) }), 0`); let s0 = await W('lines');
    await X(`rngClear({ key: K, a: { k: ${k}, t: F(0) }, b: { k: ${k + 4}, t: F(1, 4) } })`); const ch = await W('lines') !== s0; await X('undoEdit()');
    ok('되돌리기 100칸이 찬 뒤 여러 마디 지우기 → 한 번에 되돌아감', ch && await W('lines') === s0); await W('reset');
    await X(`(() => { pick(${k}); const c = edCtx(); edMoveNote(c, { k: ${k + 1}, bi: ${k + 1}, key: K, t: F(0), perc: false }, c.ce.midis); })()`);
    ok('다른 마디로 한 번 끌기 = 되돌리기 한 칸', await X('UC()') === 1, await X('undoStack.length')); await W('reset');
    await X(`(() => { pick(${k}); metaSet('ts', null); metaSet('ts', state.bars[${k}].timesig.join('/')); dynDelete(); })()`);
    ok('바뀐 것 없는 조작은 되돌리기 칸·수정으로 안 남음', await X('undoStack.length') === 0 && await W('lines') === '{}', await X('undoStack.length') + await W('lines')); await W('reset');
    // ② 음을 고쳐도 셈여림·박자·'마디 맞음'이 남음
    await X(`(() => { pick(${k}); dynAdd('ff'); metaSet('ts', '3/4'); })()`); await X(`(() => { pick(${k}); palDelete(); })()`);
    ok('음을 지워도 넣은 셈여림·박자가 남음', await X(`(() => { const c = cell(${k}); return (c.dyn || []).length === 1 && c.ts === '3/4' && !!c.bar; })()`), await J(`cell(${k})`)); await W('reset');
    // ③ 붙임줄 조각 자리에 넣기
    await X(`opInsert(K, ${k}, 'R', F(3, 4), F(1, 8), { m: 79, dia: 39 }, false)`);
    ok('붙임줄의 뒤 조각 자리에 넣으면 그 자리만 바뀜(앞 음과 겹치지 않음)', (await W('evs', k)).includes('R 3/4 1/8 79 ') && await X(`state.lineRes[K].bars[${k}].events.every(e => e.midis[0] === 79 || !E1(e).gt(F(3, 4)))`), await W('evs', k)); await W('reset');
    // ④ 길이: 같은 때 시작하는 다른 음을 밀지 않음
    await X(`(() => { pick(${k}); edDur('1/16'); })()`);
    ok('화음의 한 음 길이만 줄여도 다른 음이 마디 앞으로 밀리지 않음', await X(`state.lineRes[K].bars[${k}].events.every(e => !e.t.lt(F(0)))`), await W('evs', k)); await W('reset');
    // ⑤ 붙임줄로 이어진 음 높이
    const B = await W('evs', 30), C = await W('evs', 31);   // 31→32마디로 이어진 63
    await X(`(() => { const bb = state.lineRes[K].bars[30]; const e = bb.events.find(e => e.midis.includes(63) && E1(e).eq(bb.barLen)) || bb.events[bb.events.length - 1]; edSelect(edIdAt(K, 30, e.voice, e.t)); edPitch(1); })()`);
    const C1 = await W('evs', 31);
    ok('높이를 바꾸면 다음 마디로 이어진 음도 함께', C1.filter(s => / T$/.test(s)).every(s => / 64 T$/.test(s)) && C1.some(s => / T$/.test(s)), C1); ok('  되돌리기 한 번에 둘 다', await X('UC()') === 1);
    await X('edPatch(null)'); ok('  [↺]로 되돌리면 이어진 음도 원래대로', JSON.stringify(await W('evs', 30)) === JSON.stringify(B) && JSON.stringify(await W('evs', 31)) === JSON.stringify(C), await W('evs', 31)); await W('reset');
    await W('pickTie', 31);
    const tieSel = await X('!!(ED.sel && ED.sel.tie)'); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(200);
    ok('이어 온 음을 골라 ↑ → 앞 마디 음까지 바뀜', tieSel && JSON.stringify(await W('evs', 30)) !== JSON.stringify(B) && JSON.stringify(await W('evs', 31)) !== JSON.stringify(C), [tieSel, await W('evs', 31)]); await W('reset');
    await W('pickTie', 31); const n0 = (await W('evs', 31)).length; await p.keyboard.press('Delete'); await p.waitForTimeout(200);
    ok('이어 온 음을 골라 Delete → 지워짐', (await W('evs', 31)).length === n0 - 1, await W('evs', 31)); await W('reset');
    // ⑥ 악보대로 고치기: 같은 화음의 두 음
    const nk = await X(`state.lineRes[K].bars.findIndex(b => b.events.some(e => !e.tie && e.midis && e.midis.length > 1 && !E1(e).eq(b.barLen)))`);
    const two = await X(`(() => { const bb = state.lineRes[K].bars[${nk}], e = bb.events.find(e => !e.tie && e.midis.length > 1 && !E1(e).eq(bb.barLen)), ord = noteList(bb, e.voice).indexOf(e), v = e.voice, m = e.midis.slice(); ovFixRun(m.map(q => ({ key: K, k: ${nk}, bi: ${nk}, v, ord, xm: q, nm: q + 1 }))); return [m, noteList(state.lineRes[K].bars[${nk}], v)[ord].midis, UC()]; })()`);
    ok("'모두 악보대로' — 한 화음의 두 음이 모두 고쳐지고 되돌리기 한 번", two[0].every((m, i) => two[1][i] === m + 1) && two[2] === 1, JSON.stringify(two)); await W('reset');
    // ⑦ 박자 '악보대로': 앞 마디에서 고친 것이 이어지는 마디
    await X(`(() => { pick(${k}); metaSet('ts', '3/4'); })()`); const ts1 = await X(`state.bars[${k + 1}].timesig.join('/')`); await X(`(() => { pick(${k + 1}); metaSet('ts', null); })()`);
    ok("앞 마디에서 고친 박자가 이어지는 마디에서 '악보대로' → 여기부터 악보 박자", ts1 === '3/4' && await X(`state.bars[${k + 1}].timesig.join('/')`) !== '3/4' && await X(`state.bars[${k}].timesig.join('/')`) === '3/4', [ts1, await X(`state.bars[${k + 1}].timesig.join('/')`)]); await W('reset');
  }
  if (part === '2') {
    await edit(); const k = 21;
    // ① 범위가 안 보이게 남아 옛 범위를 지우던 것
    await X(`(() => { pick(${k}); rngExtend(edIdAt(K, ${k + 1}, state.lineRes[K].bars[${k + 1}].events[0].voice, state.lineRes[K].bars[${k + 1}].events[0].t)); })()`); const had = await X('!!ED.rng');
    await X(`pick(state.lineRes[K].bars.findIndex(b => b.events.length > 1 && !b.events[0].tie))`); const e21 = JSON.stringify(await W('evs', k)); await p.keyboard.press('Delete'); await p.waitForTimeout(250);
    ok('범위를 고른 뒤 다른 음을 고르고 Delete → 그 음만', had && JSON.stringify(await W('evs', k)) === e21 && await X('UC()') === 1, [had, await W('evs', k)]); await W('reset');
    // ② 연주모드·사용법·악보 파일 화면에서 편집 자판이 뒤의 음을 고치던 것
    await W('pick', k);
    for (const [nm, on, off] of [['사용법', `document.body.classList.add('help-open')`, `document.body.classList.remove('help-open')`], ['악보 파일', `document.body.classList.add('files-open')`, `document.body.classList.remove('files-open')`]]) {
      const s = await W('lines'); await X(on); for (const q of ['ArrowUp', 'Delete', '5']) await p.keyboard.press(q); await p.waitForTimeout(150); await X(off);
      ok(nm + ' 화면이 떠 있으면 자판이 뒤의 음을 고치지 않음', await W('lines') === s, await W('lines')); await W('reset'); await W('pick', k);
    }
    await p.keyboard.press('ArrowUp'); await p.waitForTimeout(150); const s1 = await W('lines');
    await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 60000 }); await p.waitForTimeout(300);
    for (const q of ['ArrowDown', 'ArrowUp', 'ArrowUp', 'Delete', 'Control+z']) { await p.keyboard.press(q); await p.waitForTimeout(60); }
    ok('연주모드에서 페달(↑↓)·Ctrl+Z가 뒤의 음을 고치지 않음', s1 !== '{}' && await W('lines') === s1, await W('lines'));
    await X('pfExit(true)'); await p.waitForTimeout(400); await W('reset');
    // ③ 복사 → 셋째 박에 붙이면 마디선을 넘어 이어짐(음이 사라지지 않음)
    const r = await X(`(() => { const bars = state.lineRes[K].bars; let k0 = bars.findIndex((b, i) => bars[i + 3] && [0, 1].every(j => bars[i + j].events.length > 2 && bars[i + j].events.every(e => !e.tie && !e.sus && e.voice === 'R')) && [0, 1, 2, 3].every(j => bars[i + j].barLen.eq(b.barLen)) && bars[i + 1].events.every(e => !E1(e).gt(b.barLen))); if (k0 < 0) return null;
      const L = bars[k0].barLen, n = bars[k0].events.length + bars[k0 + 1].events.length, ms = [0, 1].flatMap(j => bars[k0 + j].events.slice().sort((a, c) => a.t.v - c.t.v).map(e => e.midis.join())); ED.rng = { key: K, a: { k: k0, t: F(0) }, b: { k: k0 + 1, t: L } }; clipCopy(false); const cnt = ED.clip.cnt; ED.rng = null; ED.ptgt = { key: K, k: k0 + 1, t: F(1, 4), v: 'R' }; clipPaste();
      const out = [1, 2, 3].flatMap(j => state.lineRes[K].bars[k0 + j].events.filter(e => !e.tie && (j > 1 || !e.t.lt(F(1, 4))) && (j < 3 || e.t.lt(F(1, 4)))).sort((a, c) => a.t.v - c.t.v).map(e => e.midis.join())); return { k0, n, cnt, ms, out }; })()`);
    ok('두 마디를 복사해 둘째 박에 붙이면 모든 음이 이어서 들어감', r && r.cnt === r.n && JSON.stringify(r.ms) === JSON.stringify(r.out), JSON.stringify(r));
    ok('  되돌리기 한 번', await X('UC()') === 1); await W('reset');
    // ④ 끝 마디에 붙이다 남으면 알림
    await X(`(() => { const n = state.bars.length; ED.rng = { key: K, a: { k: ${k}, t: F(0) }, b: { k: ${k + 3}, t: F(1, 4) } }; clipCopy(false); ED.rng = null; ED.ptgt = { key: K, k: n - 1, t: F(0), v: 'R' }; clipPaste(); })()`); ok('곡 끝을 넘어 못 붙인 음은 몇 개인지 알림', /빠졌습니다/.test(await msg()), await msg()); await W('reset');
    // ⑤ 붙임줄: 앞에 같은 높이가 없으면
    await X(`(() => { const bars = state.lineRes[K].bars, kk = bars.findIndex((b, i) => i && b.events[0] && b.events.length && !b.events.some(e => e.tie) && b.events[0].t.eq(F(0)) && !bars[i - 1].events.some(e => e.midis && E1(e).eq(bars[i - 1].barLen) && e.midis.some(m => b.events[0].midis.includes(m)))); pick(kk); })()`);
    await p.waitForTimeout(200); const tb = p.locator('#edPal button[title^="앞 음과 붙임줄"]'); if (await tb.count()) await tb.first().evaluate(e => e.click()); await p.waitForTimeout(200);
    ok('⌒: 바로 앞에 같은 높이가 없으면 알리고 고치지 않음', await W('lines') === '{}' && /같은 높이/.test(await msg()), [await W('lines'), await msg()]); await W('reset');
  }
  if (part === '3') {
    await edit();
    // ① 꾸밈음이 붙은 음도 복사
    const g = await X(`(() => { const bars = state.lineRes[K].bars, k = bars.findIndex(b => b.events.some(e => e.grace && e.midis && e.midis.length && !e.tie)); if (k < 0) return null; const n = bars[k].events.filter(e => !e.tie).length, G = bars[k].events.filter(e => e.grace).length; ED.rng = { key: K, a: { k, t: F(0) }, b: { k, t: bars[k].barLen } }; clipCopy(false); ED.rng = null; const t = bars.findIndex((b, i) => i > k && b.barLen.eq(bars[k].barLen) && !b.events.some(e => e.grace)); ED.ptgt = { key: K, k: t, t: F(0), v: 'R' }; clipPaste(); const o = state.lineRes[K].bars[t].events; return { k, n, G, cnt: ED.clip.cnt, n2: o.filter(e => !e.tie).length, G2: o.filter(e => e.grace).length }; })()`);
    ok('꾸밈음이 붙은 음도 복사·붙이기(꾸밈음까지)', g && g.cnt === g.n && g.n2 === g.n && g.G2 === g.G, JSON.stringify(g)); await W('reset');
    // ② 메모를 쓰던 중 다른 메모를 누르면 그 메모가 열림
    await X(`svEditing && $('svPractice').click()`); await p.waitForTimeout(300);
    await p.click('#viewScore'); await p.waitForTimeout(500);
    const n1 = await X(`(() => { const ks = [...document.querySelectorAll('#svWrap canvas')].length; const n = state.bars[0].number, m = state.bars[3].number; window.__memo.set(n, '첫 메모', null); window.__memo.set(m, '둘째 메모', null); $('svWrap').scrollTop = 0; return [n, m, ks]; })()`); await p.waitForTimeout(500);
    const T = i => p.locator('#svWrap .sv-memo', { hasText: i ? '둘째' : '첫' }).first();
    await T(0).scrollIntoViewIfNeeded(); await T(0).click(); await p.waitForTimeout(300); const e1 = await p.evaluate(() => window.__memo.editing()); await p.keyboard.press('End'); await p.keyboard.type('!');
    const bx = await T(1).boundingBox(); await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.waitForTimeout(400);
    ok('메모를 쓰다 다른 메모를 누르면 바로 그 메모가 열림', e1 === n1[0] && await p.evaluate(() => window.__memo.editing()) === n1[1], [e1, n1, await p.evaluate(() => window.__memo.editing())]);
    ok('  쓰던 메모는 저장됨', await p.evaluate(() => window.__memo.list().some(m => /첫 메모.*!|!.*첫 메모/.test(m.t || m.text || JSON.stringify(m)))), await p.evaluate(() => JSON.stringify(window.__memo.list())));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    // ③ 연주모드 필기: Ctrl+Z는 방금 획만, 음 수정은 그대로 · 3000개를 넘으면 알림
    await edit(); await W('reset'); await W('pick', await X('state.lineRes[K].bars.findIndex(b => b.events.length > 1 && !b.events[0].tie)')); await X('edPitch(1)'); const s1 = await W('lines'); await X(`$('svPractice').click()`);
    await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 60000 }); await p.waitForTimeout(300);
    await p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); }); await p.click('#pfMemoBtn'); await p.waitForTimeout(200); await p.click('#pfInkTool button[data-t="pen"]'); await p.waitForTimeout(100);
    const pt = await p.evaluate(() => { const r = document.querySelector('#pfStage .pf-pg:not(.pf-up)').getBoundingClientRect(); return { x: r.left + r.width * 0.3, y: r.top + r.height * 0.35 }; }), N = () => p.evaluate(() => Object.keys(window.__ink.all()).length);
    const draw = async dy => { await p.mouse.move(pt.x, pt.y + dy); await p.mouse.down(); for (let i = 1; i < 9; i++) await p.mouse.move(pt.x + i * 9, pt.y + dy + (i % 2) * 3); await p.mouse.up(); await p.waitForTimeout(150); };
    const i0 = await N(); await draw(0); await draw(40); const i2 = await N(); await p.keyboard.press('Control+z'); await p.waitForTimeout(150);
    ok('필기 중 Ctrl+Z → 방금 그은 획만 되돌림(음 수정은 그대로)', i2 === i0 + 2 && await N() === i0 + 1 && await W('lines') === s1, [i0, i2, await N(), await W('lines') === s1]);
    const mx = await X('INK.max'); await X(`INK.max = inkCount()`); const i3 = await N(); await draw(80); ok('필기가 한도를 넘으면 더 그어지지 않고 알림', await N() === i3 && await p.evaluate(() => [...document.querySelectorAll('#pf *')].some(e => !e.children.length && /개까지/.test(e.textContent))), [i3, await N()]); await X(`INK.max = ${mx}`);
  }
  if (part === '4') {
    const k = await X(`(() => { const S = state.lineRes[K].bars; return S.findIndex((b, i) => i && b.kind === 'repeat1' && S[i - 1].kind !== 'repeat1' && b.events.length > 1); })()`);
    const rep = k => X(`/<measure-repeat type="start"/.test(xml(${k}))`);
    ok('% 마디가 있는 장구보', k > 0 && await rep(k), k); await edit();
    await X(`(() => { pick(${k}, state.lineRes[K].bars[${k}].events.length - 1); palDelete(); })()`);
    ok('% 마디의 음을 고치면 내보낸 MusicXML에 그 마디는 %가 아니라 고친 음으로', !(await rep(k)), k);
    const vis = await X(`(() => { const m = xml(${k}); return (m.match(/<note/g) || []).length - (m.match(/<note[^>]*print-object="no"/g) || []).length; })()`); ok('  음이 숨지 않음', vis > 0, vis);
    await X('undoEdit()'); ok('되돌리면 다시 %', await rep(k)); await W('reset');
  }
  ok('페이지 오류 없음', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); fs.rmSync(dir, { recursive: true, force: true }); console.log(fail ? 'FAIL ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL 멈춤 ' + (e.stack || e)); process.exit(1); });
