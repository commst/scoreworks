// 456번 시험: 원본은 늘 그대로, 고친 음은 이름 붙인 편집본에 — 기기·보관함·단원 공유. 묶음 넷을 함께 돌림(1분 안):
//   for g in 1 2 3 4; do NODE_PATH=/opt/npm-tools/node_modules node test/pw456.cjs $g & done; wait
// 1 이 기기: 원본 → 임시 → [저장] 이름 → 저절로 저장 · 고르기 · 되돌리기 · 이름 바꾸기 · 지우기 · 내보내는 파일 이름  2 예전 기록(hapju-edits) 옮기기 · 다시 열기 · 임시가 남음 · 저장 공간 꽉 참
// 3 보관함: 임시는 안 올림 · 편집본마다 따로 · 둘째 기기 · 곡 페이지 · 지우기 · 이때로 · 옛 모양 · 예전 악보  4 단원 공유: 편집본 골라 올리고 받기
const GR = process.argv[2] || '1';
require('./fakelib.cjs')(GR).then(async ({ ok, sleep, sample, push, jOf, idx, edit, nCommits, msgs, pub, device, done, edKey, edOf, headFiles, SONG, OTHER, fs }) => {
  const f = `/tmp/pw456-${process.pid}-${GR}.pdf`; fs.writeFileSync(f, sample('1aeefe07'));
  const openF = async D => { await D.p.setInputFiles('#pdfInput', f); await D.p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !window.__pa.loading(), null, { timeout: 90000 }); await sleep(900); };
  const E = (D, fn, ...a) => D.p.evaluate(([f, a]) => window.__eds[f](...a), [fn, a]);
  const pill = D => D.p.evaluate(() => { const b = document.getElementById('edPill'), s = document.getElementById('edSaveBtn'); return { on: !b.hidden, t: b.textContent.trim(), save: !s.hidden }; });
  const cnt = D => D.p.evaluate(() => window.__chk.count());
  // 줄의 음 높이(원본이 정말 그대로인지): 지금 화면에 쓰는 결과
  const sig = D => D.p.evaluate(() => JSON.stringify(Object.values(window.__pa.state.lineRes).map(r => r.bars.map(b => b.events.map(e => [e.t.toString(), e.dur.toString(), (e.midis || []).join(',')].join('|'))))));
  const menu = async (D, re) => { await D.p.evaluate(() => { if (document.getElementById('edPop').hidden) document.getElementById('edPill').click(); }); const hit = await D.p.evaluate(re => { const b = [...document.querySelectorAll('#edPop button')].find(b => new RegExp(re).test(b.textContent)); if (b) b.click(); return !!b; }, re); await sleep(250); return hit; };
  const nameIt = async (D, v) => { await D.p.waitForSelector('#edAskName'); if (v != null) await D.p.fill('#edAskName', v); const t = await D.p.inputValue('#edAskName'); await D.p.click('#edAskOk'); await sleep(250); return t; };

  if (GR === '1') {
    const A = await device('내 컴퓨터', false); await A.page(); await openF(A); const s0 = await sig(A);
    let P = await pill(A); ok(P.on && P.t === '원본' && !P.save, '처음: 원본 ' + JSON.stringify(P));
    await A.note(0, 0, 1, ''); await A.note(1, 0, 2, ''); P = await pill(A); ok(/고치는 중.*2/.test(P.t) && P.save && (await E(A, 'id')) === '~', '원본에서 고치면: 따로 고치는 중 + [저장] ' + P.t);
    ok((await cnt(A)) === 2 && (await sig(A)) !== s0, '고친 음이 화면에 보임'); const s1 = await sig(A);
    ok(await menu(A, '^원본') && (await sig(A)) === s0 && (await cnt(A)) === 0, '[원본]을 고르면 PDF에서 읽은 그대로'); ok(await menu(A, '저장하지 않은') && (await sig(A)) === s1, '저장하지 않은 편집으로 다시 오면 고친 것이 그대로');
    await A.p.keyboard.press('Control+KeyS'); let d = await nameIt(A); ok(/ \(편집\)$/.test(d), 'Ctrl+S → 이름 물음, 기본 이름 ' + d); P = await pill(A); ok(P.t === '편집' && (await E(A, 'name')) === d && !P.save && (await sig(A)) === s1, '저장 뒤: 편집본 이름이 보이고 [저장]은 사라짐 ' + P.t);
    const rec = await E(A, 'rec'); ok(Object.keys(rec.E).filter(k => k && k !== '~').length === 1 && !rec.E['~'], '임시는 남지 않음 ' + Object.keys(rec.E));
    await A.note(2, 0, 1, ''); ok((await cnt(A)) === 3 && (await E(A, 'list'))[0].n === 3 && (await pill(A)).t === '편집', '이름을 정한 뒤로는 그 편집본에 저절로 저장'); const s3 = await sig(A);
    // 되돌리기
    await A.p.evaluate(() => window.__chk.undo()); ok((await sig(A)) === s1, '되돌리기는 편집본 안에서'); await A.note(2, 0, 1, ''); ok((await sig(A)) === s3, '다시 고침');
    // 원본에서 한 번 더 고치고 다른 이름으로
    await menu(A, '^원본'); await A.note(3, 0, 1, ''); ok((await cnt(A)) === 1, '원본에서 새로 고치기 시작(앞 편집본과 섞이지 않음)'); await A.p.click('#edSaveBtn'); await A.p.waitForSelector('#edAskName'); ok((await A.p.inputValue('#edAskName')).endsWith('(편집 2)'), '둘째 기본 이름 ' + await A.p.inputValue('#edAskName'));
    await A.p.fill('#edAskName', d); await A.p.click('#edAskOk'); ok(/같은 이름/.test(await A.p.textContent('.ed-ask .ed-err')), '같은 이름은 받지 않음'); await A.p.fill('#edAskName', '원본'); await A.p.click('#edAskOk'); ok(/쓸 수 없는/.test(await A.p.textContent('.ed-ask .ed-err')), "'원본'이라는 이름도 안 됨"); await nameIt(A, '늘봄 연주용');
    ok((await E(A, 'list')).length === 2 && (await pill(A)).t === '늘봄 연주용', '편집본 둘'); await A.p.screenshot({ path: '/tmp/pw456-bar.png' });
    // 이름 바꾸기 · 다른 이름으로 저장 · 지우기
    await menu(A, '이름 바꾸기'); await nameIt(A, '늘봄 1월'); ok((await pill(A)).t === '늘봄 1월', '이름 바꾸기'); await menu(A, '다른 이름으로 저장'); await nameIt(A, '늘봄 2월'); ok((await E(A, 'list')).length === 3 && (await cnt(A)) === 1, '편집본을 다른 이름으로 하나 더'); await A.note(4, 0, 1, ''); await menu(A, '늘봄 1월'); ok((await cnt(A)) === 1, '앞 편집본은 그대로');
    await menu(A, '지우기'); ok((await E(A, 'id')) === '' && (await E(A, 'list')).length === 2 && (await sig(A)) === s0 && /원본은 그대로/.test(A.dlg.slice(-1)[0]), '지우면 원본으로 · ' + A.dlg.slice(-1)[0].slice(0, 60));
    // 고친 것을 다 되돌리면 다시 원본
    await A.note(0, 0, 1, ''); await A.p.evaluate(() => window.__chk.undo()); ok((await E(A, 'id')) === '' && (await pill(A)).t === '원본' && !(await pill(A)).save, '임시에서 모두 되돌리면 다시 원본'); await A.note(0, 0, 1, ''); await menu(A, '버리기'); ok((await E(A, 'id')) === '' && (await sig(A)) === s0 && (await E(A, 'draft')) === 0, '[버리기]');
    // 임시를 둔 채 원본에서 또 고침 → 앞 임시는 이름 붙여 저장해 둠
    await A.note(0, 0, 1, ''); await menu(A, '^원본'); await A.note(1, 0, 1, ''); await sleep(150); ok((await E(A, 'list')).length === 3 && (await E(A, 'draft')) === 1 && /저장해 두고/.test(await A.p.textContent('#msg')), '임시가 있는데 원본에서 또 고치면 앞 것은 저장해 둠 ' + (await A.p.textContent('#msg')).slice(0, 50)); await menu(A, '버리기');
    // ✓ 맞음은 원본에도
    await A.p.evaluate(() => { const k = Object.keys(window.__pa.state.lineRes)[0]; window.__ed.okBar ? window.__ed.okBar(k, 3, true) : 0; });
    // 내보내는 파일 이름
    const dn = async (sel, name) => { await A.p.evaluate(s => { window.__dn = ''; if (!window.__ck) { window.__ck = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__dn = this.download; return; } return window.__ck.call(this); }; } document.querySelector(s).click(); }, sel); await A.p.waitForFunction(() => window.__dn, null, { timeout: 20000 }); return A.p.evaluate(() => window.__dn); };
    await menu(A, '늘봄 2월'); const n1 = await dn('#exportMidiBtn'), n2 = await dn('#exportXmlBtn'), n3 = await dn('#editExport'); await A.p.evaluate(() => document.querySelectorAll('.edit-back').forEach(e => e.remove())); await menu(A, '^원본'); const n4 = await dn('#exportMidiBtn');
    ok(n1 === '늘봄 2월.mid' && n2 === '늘봄 2월.musicxml' && n3 === '늘봄 2월_수정.json' && !/늘봄/.test(n4), '내보내는 파일 이름 = 편집본 이름 ' + [n1, n2, n3, n4].join(' · '));
    // 악기 설정·메모는 함께 씀
    await A.p.evaluate(() => window.__memo.set(3, '여기서 숨')); await menu(A, '늘봄 2월'); ok((await A.p.evaluate(() => window.__memo.list().length)) === 1, '메모는 원본과 편집본이 함께');
  }
  if (GR === '2') {
    const A = await device('내 컴퓨터', false); await A.page(); await openF(A); const s0 = await sig(A), r = await A.note(0, 0, 1, ''), fp = (await E(A, 'fps'))[0]; await sleep(900); const s1 = await sig(A);
    await A.reload(); await openF(A); ok((await E(A, 'id')) === '~' && (await sig(A)) === s1 && (await pill(A)).save, '이름을 정하지 않고 닫아도 다시 열면 그대로(임시)'); const L = (await E(A, 'rec')).E['~'].lines;
    await E(A, 'save', '가'); await A.reload(); await openF(A); ok((await E(A, 'name')) === '가' && (await sig(A)) === s1, '다시 열면 마지막에 쓰던 편집본'); await menu(A, '^원본'); await A.reload(); await openF(A); ok((await E(A, 'id')) === '' && (await sig(A)) === s0 && (await E(A, 'list')).length === 1, '원본을 보다 닫으면 원본으로');
    // 455번까지의 기록
    const old = async (D, lines) => { await D.p.evaluate(([fp, lines]) => { localStorage.removeItem('hapju-eds:' + fp); localStorage.setItem('hapju-edits:' + fp, JSON.stringify({ lines, title: '아름다운나라', file: 'a.pdf', updated: '2026-12-20T01:02:03.000Z' })); }, [fp, lines]); await D.reload(); await openF(D); };
    await old(A, L); let K = await A.p.evaluate(fp => [localStorage.getItem('hapju-edits:' + fp), !!localStorage.getItem('hapju-eds:' + fp)], fp);
    ok((await E(A, 'id')) === 'e0' && / \(편집\)$/.test(await E(A, 'name')) && (await sig(A)) === s1 && K[0] === null && K[1], '예전에 고쳐 둔 곡: 편집본으로 옮겨지고 그대로 보임 ' + await E(A, 'name')); await menu(A, '^원본'); ok((await sig(A)) === s0, '예전에 고쳐 둔 곡도 원본을 볼 수 있음');
    await old(A, { [Object.keys(L)[0]]: { 3: { ok: 1 } } }); ok((await E(A, 'id')) === '' && (await E(A, 'rec')).E[''].lines[Object.keys(L)[0]][3].ok === 1 && !(await E(A, 'list')).length, '✓ 맞음 표시만 있던 것은 원본에');
    // 저장 공간이 꽉 차 옮기지 못하면 옛 기록이 남음
    await A.p.evaluate(([fp, L]) => { localStorage.removeItem('hapju-eds:' + fp); localStorage.setItem('hapju-edits:' + fp, JSON.stringify({ lines: L, title: 'x' })); }, [fp, L]); await A.p.close(); await A.page(); await A.p.evaluate(() => { window.__si = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/^hapju-eds:/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return window.__si.call(this, k, v); }; }); await openF(A);
    ok((await sig(A)) === s1 && !!(await A.p.evaluate(fp => localStorage.getItem('hapju-edits:' + fp), fp)), '저장 공간이 꽉 차 옮기지 못해도 고친 음은 보이고 옛 기록이 남음');
    // 이 기기에 저장된 악보: 지우면 편집본도
    await A.p.evaluate(() => { Storage.prototype.setItem = window.__si; }); await A.reload(); await openF(A); await A.p.evaluate(() => document.getElementById('closeBtn').click()); await sleep(300); await A.p.evaluate(() => { document.getElementById('storeBox').open = true; }); await sleep(200); const st = await A.p.evaluate(() => document.getElementById('storeList').textContent); ok(/편집본/.test(st), '저장된 악보 목록에 편집본 ' + st.slice(0, 60)); await A.p.evaluate(() => document.getElementById('storeClearAll').click()); await sleep(200); await openF(A); ok((await sig(A)) === s0 && !(await E(A, 'list')).length, '지우면 원본만');
    // 파트보를 함께: 편집본 하나가 총보·파트보를 함께 담음
    const f2 = f.replace('.pdf', '-p.pdf'); fs.writeFileSync(f2, sample('0864d10f')); await A.p.setInputFiles('#extraInput', f2).catch(() => {}); await A.p.waitForFunction(() => window.__eds.fps().length === 2, null, { timeout: 30000 }).catch(() => {}); await sleep(600); const n2 = (await E(A, 'fps')).length; ok(n2 === 2, '파트보를 더함');
    if (n2 === 2) { await A.note(0, 0, 1, ''); await A.p.evaluate(() => { const S = window.__pa.state, l = S.lineList.find(l => l.sourceScore && l.sourceScore !== S.score), k = window.__pa.cfgKey(l.id), C = window.__chk; for (let bi = 0; bi < 60; bi++) { const L = C.raw(k, bi); if (L && L.length > 1 && L[0].midis) { C.setEdit(k, bi, 'R', 0, L[0], { m: [L[0].midis[0] + 1] }); break; } } }); ok((await E(A, 'draft')) === 2, '총보·파트보에서 고친 음을 함께 셈 ' + await E(A, 'draft')); await E(A, 'save', '함께'); await menu(A, '^원본'); ok((await cnt(A)) === 0 && (await sig(A)).length > 0, '원본: 둘 다 고친 음 없음'); await menu(A, '함께'); ok((await E(A, 'list'))[0].n === 2, '편집본: 둘 다'); }
    fs.unlinkSync(f2);
  }
  if (GR === '3') {
    const A = await device('PC'); await A.page(); await A.open(); const fp = (await A.T('fps'))[0], s0 = await sig(A);
    await A.note(0, 0, 1, ''); await sleep(1200); await A.settle(); ok(!jOf(SONG) || !Object.keys(jOf(SONG).edits || {}).length, '이름을 정하기 전에는 보관함에 올리지 않음'); await E(A, 'save', '첫째'); await sleep(1000); await A.settle(); let J = jOf(SONG);
    ok(J && edKey(J, fp) && edOf(J, fp).name === '첫째' && !J.edits[fp] && /편집본 '첫째'/.test(msgs(1)[0]), '이름을 정하면 그 편집본만 올림 ' + msgs(1)[0]); const s1 = await sig(A), id1 = edKey(J, fp).split('/')[0];
    await menu(A, '^원본'); await A.note(1, 0, 1, ''); await E(A, 'save', '둘째'); await sleep(1000); await A.settle(); J = jOf(SONG); ok(Object.keys(J.edits).length === 2 && idx().songs[SONG].eds === 2, '편집본 둘이 따로 ' + Object.values(J.edits).map(e => e.name)); const s2 = await sig(A);
    // 둘째 기기: 처음이면 가장 나중에 저장한 것
    const B = await device('아이패드'); await B.page(); await B.open(); await sleep(400); ok((await E(B, 'name')) === '둘째' && (await sig(B)) === s2 && (await E(B, 'list')).length === 2, '처음 여는 기기: 나중에 저장한 편집본으로 · 목록 둘 ' + await E(B, 'name')); await menu(B, '첫째'); ok((await sig(B)) === s1, '다른 편집본 고르기'); await menu(B, '^원본'); ok((await sig(B)) === s0, '원본은 그대로');
    await B.home(); await B.open(); ok((await E(B, 'id')) === '' && (await sig(B)) === s0, '다시 열면 마지막에 보던 것(원본)');
    // 곡 페이지에서 골라 열기
    const page = async D => { await D.home(); await D.p.evaluate(s => { [...document.querySelectorAll('#libGrid .lib-card')].find(c => c.textContent.includes(s)).querySelector('.lib-cv').click(); }, SONG); await sleep(900); };
    { const e0 = await B.p.evaluate(s => { window.__lib; document.getElementById('tbLib').click(); const b = document.querySelector('.lib-crumb .lib-back'); if (b) b.click(); [...document.querySelectorAll('#libGrid .lib-card')].find(c => c.textContent.includes(s)).querySelector('.lib-cv').click(); return [...document.querySelectorAll('#libSong .lib-er')].map(r => r.textContent); }, OTHER); ok(e0.length === 1 && /원본 열기/.test(e0[0]), '한 번도 저장하지 않은 곡 페이지에도 원본 줄 ' + e0.join('/')); }
    await page(B); await B.p.screenshot({ path: '/tmp/w/song.png' }); const rows = await B.p.evaluate(() => [...document.querySelectorAll('#libSong .lib-er')].map(r => r.querySelector('b').textContent + '|' + r.querySelector('small').textContent)); ok(rows.length === 3 && /둘째\|음 1곳/.test(rows.join()), '곡 페이지: 원본 악보·편집본 ' + rows.join(' / ')); await B.p.screenshot({ path: '/tmp/pw456-song.png', fullPage: true });
    await B.p.evaluate(() => [...document.querySelectorAll('#libSong .lib-er')].find(r => /첫째/.test(r.textContent)).querySelector('.lib-eop').click()); await B.loaded(); await sleep(500); ok((await E(B, 'name')) === '첫째' && (await sig(B)) === s1, '곡 페이지에서 고른 편집본으로 열림');
    // 두 기기가 같은 편집본의 다른 마디 · 서로 다른 편집본
    await B.note(3, 0, 1); await sleep(1000); await B.settle(); await A.note(4, 0, 2); await sleep(1000); await A.settle(); await sleep(400); await A.settle(); J = jOf(SONG); const by = n => Object.values(J.edits).find(e => e.name === n); const nn = e => Object.values(e.lines).reduce((a, L) => a + Object.keys(L).length, 0);
    ok(nn(by('첫째')) === 2 && nn(by('둘째')) === 2, '두 기기가 서로 다른 편집본을 고쳐도 둘 다 남음 ' + nn(by('첫째')) + '·' + nn(by('둘째'))); ok((await E(A, 'list')).find(x => x.name === '첫째').n === 2, '다른 기기가 고친 편집본이 이 기기에도(보고 있지 않아도)'); ok((await sig(A)) !== s1 && (await E(A, 'name')) === '둘째', '보고 있는 것은 그대로');
    // 이름 바꾸기 · 지우기가 다른 기기에도
    await menu(A, '첫째'); await E(A, 'rename', id1, '첫째 고침'); await sleep(1000); await A.settle(); await B.T('title', '제목'); await sleep(1700); await B.settle(); ok((await E(B, 'name')) === '첫째 고침', '이름 바꾸기가 다른 기기에도 ' + await E(B, 'name'));
    await A.p.evaluate(id => window.__eds.del(id), id1); await sleep(1000); await A.settle(); J = jOf(SONG); ok(J.edits[id1 + '/' + fp].gone && idx().songs[SONG].eds === 1, '지우면 보관함에서도 ' + msgs(1)[0]); await B.T('title', '제목 2'); await sleep(1700); await B.settle(); ok((await E(B, 'id')) === '' && (await E(B, 'list')).length === 1 && (await sig(B)) === s0, '다른 기기에서도 사라지고 원본을 봄 ' + await B.p.textContent('#msg'));
    // 저장 기록 '이때로': 지운 편집본을 되살림
    await page(A); await sleep(700); const rv = await A.p.evaluate(() => { const li = [...document.querySelectorAll('#libSong .lib-hl li')].filter(l => /첫째/.test(l.textContent) && /이때로/.test(l.textContent) && !/지움/.test(l.textContent))[0]; if (!li) return [...document.querySelectorAll('#libSong .lib-hl li')].map(l => l.textContent).join(' / '); li.querySelector('.lib-hb').click(); return ''; }); await sleep(1800); J = jOf(SONG); ok(!rv && !J.edits[id1 + '/' + fp].gone, "'이때로': 지운 편집본이 되살아남 " + rv.slice(0, 200)); await B.home(); await B.open(); await sleep(500); ok((await E(B, 'list')).some(x => x.id === id1), '다른 기기에도 되살아남');
    // 옛 판이 올린 모양(지문에 바로) → 편집본으로
    const C = await device('새 기기'); push(m => { const J = { format: 'scoreworks-song', v: 1, title: SONG, saved: '2026-12-30T00:00:00.000Z', by: '옛 기기', files: {}, settings: {}, edits: { [fp]: { file: 'x', title: 't', lines: by('둘째').lines } } }; m.set(SONG + '/scoreworks.json', Buffer.from(JSON.stringify(J))); }, '옛 모양'); await C.page(); await C.open(); await sleep(400); ok((await E(C, 'id')) === 'e0' && (await cnt(C)) >= 2, '옛 판이 저장한 음 수정은 편집본으로 ' + await E(C, 'name')); await C.note(5, 0, 1); await sleep(1000); await C.settle(); J = jOf(SONG); ok(!J.edits[fp] && J.edits['e0/' + fp] && nn(J.edits['e0/' + fp]) >= 3, '다음 저장 때 새 모양으로');
    // 총보를 새로 넣어도 옛 총보는 그대로
    const fullN = '아름다운나라_총보 새판.pdf'; await page(C); await C.p.click('.lib-fadd'); await C.p.setInputFiles('#libNewFull', { name: fullN, mimeType: 'application/pdf', buffer: Buffer.concat([sample('1aeefe07'), Buffer.from('\n%new\n')]) }); await C.p.click('#libNewGo'); await sleep(2500); await C.p.screenshot({ path: '/tmp/new.png' }); console.log('msg', await C.p.textContent('#libNewMsg'), '|', await C.p.textContent('#msg'));
    const ks = [...headFiles().keys()].filter(k => k.startsWith(SONG + '/')); ok(ks.includes(SONG + '/예전 악보/아름다운나라_총보.pdf') && ks.includes(SONG + '/' + fullN) && !ks.includes(SONG + '/아름다운나라_총보.pdf'), '옛 총보는 예전 악보/로 옮겨 남음 ' + ks.filter(k => /총보/.test(k)).join(' · ')); const r2 = await C.p.evaluate(() => [...document.querySelectorAll('#libSong .lib-er')].map(r => r.textContent)); ok(r2.some(t => /예전 악보/.test(t)), '곡 페이지에 예전 악보');
    await C.p.evaluate(() => [...document.querySelectorAll('#libSong .lib-er.old')][0].querySelector('.lib-eop').click()); await C.loaded(); await sleep(400); ok((await C.p.evaluate(() => window.__pa.state.fileName)) === '아름다운나라_총보.pdf' && (await cnt(C)) >= 3, '예전 악보도 고친 것과 함께 열림');
  }
  if (GR === '4') {
    const A = await device('관리자'); await A.page(); await openF(A); const s0 = await sig(A); await A.note(0, 0, 1, ''); await sleep(900); const save = async () => { await A.p.evaluate(() => document.getElementById('ghSave').click()); await sleep(900); };
    await save(); ok(!Object.keys(pub).length && /이름을 정해/.test(await A.p.textContent('.ed-ask')), '저장하지 않은 편집은 이름부터'); await nameIt(A, '연주용'); await sleep(1000); const pth = () => Object.keys(pub).find(k => !/index/.test(k)); let S = JSON.parse(pub[pth()]); ok(S.ed.name === '연주용' && S.edits.length === 1, '이름을 정하면 이어서 공유 ' + S.ed.name); const s1 = await sig(A);
    const M = await device('단원', false); await M.page(); const take = async () => { await openF(M); if (await M.p.evaluate(() => !document.getElementById('ghOffer').hidden)) await M.p.click('#ghOfferOk'); else await M.p.evaluate(() => document.getElementById('ghLoad').click()); await sleep(1200); };
    await openF(M); const mine = await M.note(5, 0, 3, '내 것'); const sm = await sig(M); await sleep(900); await M.reload(); await take(); ok((await E(M, 'name')) === '연주용' && (await sig(M)) === s1, '단원: 받은 편집본을 봄 · 제가 고친 것과 섞이지 않음'); let L = await E(M, 'list'); ok(L.length === 2 && L.find(x => x.name === '연주용').rcv, '단원이 고친 편집본은 그대로 ' + L.map(x => x.name)); await menu(M, '^원본'); ok((await sig(M)) === s0, '단원도 원본을 볼 수 있음'); await menu(M, '내 것'); ok((await sig(M)) === sm, '단원이 고친 것 그대로');
    await A.note(1, 0, 1, ''); await sleep(900); await save(); const s2 = await sig(A); await M.reload(); await take(); ok((await E(M, 'name')) === '연주용' && (await sig(M)) === s2 && (await E(M, 'list')).length === 2, '다시 공유하면 같은 편집본이 새것으로'); await M.reload(); await openF(M); ok((await sig(M)) === s2, '다시 열어도 받은 편집본');
    await menu(A, '^원본'); await sleep(900); await save(); S = JSON.parse(pub[pth()]); ok(S.ed.id === '' && !S.edits.length, '원본을 공유'); await M.reload(); await take(); ok((await E(M, 'id')) === '' && (await sig(M)) === s0 && (await E(M, 'list')).length === 2, '원본을 공유하면 단원도 원본으로(받은 편집본은 남음)');
    // 예전 판이 올린 공유(편집본 표시 없음)
    S.edits = [{ fp: (await E(A, 'fps'))[0], file: 'a', title: 't', lines: (await E(A, 'rec')).E[(await E(A, 'list'))[0].id].lines }]; delete S.ed; S.saved = new Date().toISOString(); pub[pth()] = JSON.stringify(S); const N = await device('단원2', false); await N.page(); await openF(N); await N.p.click('#ghOfferOk'); await sleep(1200); ok((await E(N, 'id')) === 'e0' && (await sig(N)) === s2, '예전 판이 올린 공유도 편집본으로 받음 ' + await E(N, 'name'));
    // 설정 파일로 옮기기(임시 포함)
    await menu(A, '^원본'); await A.note(6, 0, 1, ''); const w = A.p.waitForEvent('download'), dn = await A.p.evaluate(() => { let n = ''; const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { n = this.download; return c.call(this); }; document.getElementById('setExport').click(); HTMLAnchorElement.prototype.click = c; return n; }); const dl = await w, fj = '/tmp/pw456-set.json'; await dl.saveAs(fj); const sd = await sig(A); await N.p.setInputFiles('#setImport', fj); await sleep(900); ok((await E(N, 'id')) === '~' && (await sig(N)) === sd && / \(편집\)_설정\.json$/.test(dn), '설정 파일: 저장하지 않은 편집도 옮겨짐 ' + dn); fs.unlinkSync(fj);
    await N.p.setInputFiles('#setImport', []).catch(() => {});
  }
  fs.unlinkSync(f); await done();
}).catch(e => { console.log(`FAIL [${GR}] 시험이 멈춤: ` + String(e && e.stack).slice(0, 600)); process.exit(1); });
