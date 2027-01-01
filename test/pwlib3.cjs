const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 400번 시험: 보관함 새 곡 넣기(402번부터 단추는 숨김 — 칸은 단추 click으로 열어 시험) · 저장 기록 [이때로] · 두 기기가 같은 곳을 고쳤을 때 [그 기기 것으로 바꾸기]
// 가짜 git 저장소(빈 저장소에서 시작 — 409)에 [새 곡 넣기]로 총보 1 + 파트보 2를 올리면 README 첫 커밋 + 곡 폴더 커밋, 올린 파일은 받지 않고 바로 열림,
// 곡 페이지 [총보·파트보 더하기]로 파트보 하나 더하기, 저장 기록 [이때로]로 scoreworks.json을 그때 것으로(열어 둔 곡에도 입힘),
// 같은 마디를 두 기기가 고치면 저장 표시에 빨간 점 + 저장 판 띠 → [그 기기 것으로 바꾸기]면 그 값으로 다시 저장.
// 배포본(index.html)을 commst.github.io 주소로 띄움. NODE_PATH=/opt/npm-tools/node_modules node test/pwlib3.cjs
const { chromium } = require('playwright'); const fs = require('fs'); const crypto = require('crypto');
const SM = process.env.SAMPLES || __SWR + '/samples/'; const sample = pre => SM + fs.readdirSync(SM).find(f => f.startsWith(pre));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const CORS = { 'access-control-allow-origin': '*' };
const bsha = buf => crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf])).digest('hex');
// ---- 가짜 git(빈 저장소에서 시작) ----
const G = { blobs: {}, trees: {}, commits: {}, head: null, n: 0, blobGets: 0, blobPosts: 0 };
const newTree = files => { const id = crypto.createHash('sha1').update('t' + (++G.n)).digest('hex'); for (const b of files.values()) G.blobs[bsha(b)] = b; G.trees[id] = files; return id; };
const newCommit = (tree, parent, message) => { const id = crypto.createHash('sha1').update('c' + (++G.n)).digest('hex'); G.commits[id] = { tree, parent, message, date: new Date(Date.now() + G.n * 1000).toISOString() }; return id; };
const headFiles = () => G.head ? G.trees[G.commits[G.head].tree] : new Map();
const SONG = '아름다운나라';
const otherDevice = (fn, msg) => { const files = new Map(headFiles()), p = SONG + '/scoreworks.json', J = JSON.parse(files.get(p).toString()); fn(J); files.set(p, Buffer.from(JSON.stringify(J))); G.head = newCommit(newTree(files), G.head, msg); };
const curJ = () => { const b = headFiles().get(SONG + '/scoreworks.json'); return b ? JSON.parse(b.toString()) : null; };
const nCommits = () => { let n = 0; for (let c = G.head; c; c = G.commits[c].parent) n++; return n; };
const lastMsg = () => G.head ? G.commits[G.head].message : '';
const FULL = fs.readFileSync(sample('1aeefe07')), DAE = fs.readFileSync(sample('0864d10f')), GEO = fs.readFileSync(sample('14f8edf6')), KK = fs.readFileSync(sample('5a982309'));
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
  const errs = []; const dialogs = [];
  const LIBAPI = 'https://api.github.com/repos/commst/scoreworks-library';
  const newPage = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { dialogs.push(d.message()); d.accept(); });
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(u => u.href.startsWith('https://raw.githubusercontent.com/'), r => r.fulfill({ status: 404, headers: CORS, body: '' }));
    await p.route(u => u.href.startsWith('https://api.github.com/repos/commst/scoreworks/'), r => r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT' } }) : r.fulfill({ status: 404, headers: CORS, contentType: 'application/json', body: '{}' }));
    await p.route(u => u.href.startsWith(LIBAPI), r => {
      const q = r.request(), u = new URL(q.url()), path = decodeURIComponent(u.pathname.slice('/repos/commst/scoreworks-library'.length)), M = q.method();
      if (M === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,POST,PATCH' } });
      const J = (o, st) => r.fulfill({ status: st || 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(o) }), NF = () => J({ message: 'Not Found' }, 404), EMPTY = () => J({ message: 'Git Repository is empty.' }, 409);
      const body = M === 'GET' ? null : JSON.parse(q.postData() || '{}');
      if (path === '') return J({ default_branch: 'dev', private: true, html_url: 'https://github.com/commst/scoreworks-library', permissions: { push: true } });
      if (path === '/git/trees/dev' && M === 'GET') { if (!G.head) return EMPTY(); const t = [], dirs = new Set(); for (const [pth, bf] of headFiles()) { t.push({ path: pth, type: 'blob', sha: bsha(bf), size: bf.length }); const sg = pth.split('/'); for (let i = 1; i < sg.length; i++) dirs.add(sg.slice(0, i).join('/')); } for (const d of dirs) t.push({ path: d, type: 'tree', sha: 'd' }); return J({ sha: G.commits[G.head].tree, tree: t, truncated: false }); }
      if (path === '/git/blobs' && M === 'POST') { if (!G.head) return EMPTY(); G.blobPosts++; const bf = Buffer.from(body.content, body.encoding === 'base64' ? 'base64' : 'utf8'); G.blobs[bsha(bf)] = bf; return J({ sha: bsha(bf) }, 201); }
      if (path.startsWith('/git/blobs/')) { G.blobGets++; const bf = G.blobs[path.slice(11)]; return bf ? r.fulfill({ status: 200, headers: CORS, contentType: 'application/octet-stream', body: bf }) : NF(); }
      if (path === '/git/ref/heads/dev') return G.head ? J({ ref: 'refs/heads/dev', object: { sha: G.head, type: 'commit' } }) : EMPTY();
      if (path.startsWith('/git/commits/') && M === 'GET') { const c = G.commits[path.slice(13)]; return c ? J({ sha: path.slice(13), tree: { sha: c.tree } }) : NF(); }
      if (path === '/contents/README.md' && M === 'PUT') { if (G.head) return J({ message: 'sha wasn\'t supplied' }, 422); G.head = newCommit(newTree(new Map([['README.md', Buffer.from(body.content, 'base64')]])), null, body.message); return J({ content: {}, commit: { sha: G.head } }, 201); }
      if (path.startsWith('/contents/') && M === 'GET') { if (!G.head) return NF(); const c = G.commits[u.searchParams.get('ref')] || G.commits[G.head], bf = G.trees[c.tree].get(path.slice(10)); return bf ? J({ sha: bsha(bf), path: path.slice(10), content: bf.toString('base64'), encoding: 'base64' }) : NF(); }
      if (path === '/git/trees' && M === 'POST') { const files = new Map(G.trees[body.base_tree]); for (const e of body.tree) { if (e.sha === null) files.delete(e.path); else if (e.sha) { if (!G.blobs[e.sha]) return J({ message: 'bad sha' }, 422); files.set(e.path, G.blobs[e.sha]); } else files.set(e.path, Buffer.from(e.content, 'utf8')); } return J({ sha: newTree(files) }, 201); }
      if (path === '/git/commits' && M === 'POST') return J({ sha: newCommit(body.tree, body.parents[0], body.message) }, 201);
      if (path === '/git/refs/heads/dev' && M === 'PATCH') { if (G.commits[body.sha].parent !== G.head) return J({ message: 'Update is not a fast forward' }, 422); G.head = body.sha; return J({ object: { sha: G.head } }); }
      if (path === '/commits') { const L = [], pth = u.searchParams.get('path'); for (let c = G.head; c && L.length < 8; c = G.commits[c].parent) { const pa = G.commits[c].parent, a = G.trees[G.commits[c].tree], bb = pa ? G.trees[G.commits[pa].tree] : new Map(); let touched = !pth; if (pth) for (const k of new Set([...a.keys(), ...bb.keys()])) if (k.startsWith(pth + '/') && a.get(k) !== bb.get(k)) touched = true; if (touched) L.push({ sha: c, commit: { message: G.commits[c].message, author: { name: 'commst', date: G.commits[c].date } } }); } return J(L); }
      return NF();
    });
    await p.route(u => u.protocol === 'https:' && !/^(cdn\.jsdelivr\.net|commst\.github\.io|api\.github\.com|raw\.githubusercontent\.com)$/.test(u.hostname), r => r.abort());
    await p.route('https://commst.github.io/scoreworks/**', r => { const f = r.request().url().split('/scoreworks/')[1].split('?')[0] || 'index.html'; const fp = __SWR + '/scoreplay/' + f; return fs.existsSync(fp) ? r.fulfill({ path: fp, headers: CORS }) : r.fulfill({ status: 404, body: '' }); });
    await p.addInitScript(() => { localStorage.setItem('hapju-gh-token', 'test-token'); });
    await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok'); await p.waitForTimeout(800);
    await p.evaluate(() => window.__libT.ms(1200)); return p; };
  const T = (p, fn, ...a) => p.evaluate(([f, a]) => window.__libT[f](...a), [fn, a]);
  const waitN = async (n, ms) => { const t0 = Date.now(); while (nCommits() < n && Date.now() - t0 < (ms || 15000)) await new Promise(r => setTimeout(r, 200)); return nCommits(); };
  const loaded = (p, re) => p.waitForFunction(r => /읽었습니다/.test(document.getElementById('fileInfo').textContent + document.getElementById('partsFileInfo').textContent) && !document.body.classList.contains('welcome') && new RegExp(r).test(document.getElementById('msg').textContent), re || '보관함에서', { timeout: 120000 });
  const settle = p => p.waitForFunction(() => { const s = window.__libT.st(); return !s.saving && !s.timer; }, null, { timeout: 20000 }).catch(() => {});
  const pdf = (name, buffer) => ({ name, mimeType: 'application/pdf', buffer });
  // 1. 빈 저장소 → 안내 + [새 곡 넣기] → 총보 1 · 파트보 2 → README 첫 커밋 + 곡 폴더 커밋
  const p = await newPage();
  await p.waitForFunction(() => !document.getElementById('libSetup').hidden && !document.getElementById('libSetupEmpty').hidden, null, { timeout: 10000 });
  ok(/Upload files/.test(await p.textContent('#libSetupEmpty')) && !/새 곡 넣기/.test(await p.textContent('#libSetupEmpty')), '빈 보관함 안내: GitHub에서 올리기(402번 — [새 곡 넣기]는 잠시 뺌)');
  ok(!(await p.isVisible('#libNewBtn')), '402번: [새 곡 넣기] 단추는 숨김');
  await p.evaluate(() => document.getElementById('libNewBtn').click()); await p.waitForSelector('#libNew:not([hidden])');   // 코드는 남겨 둠(되살릴 때)
  ok(await p.evaluate(() => document.getElementById('libNewGo').disabled), '파일을 고르기 전 [보관함에 넣기]는 꺼짐');
  await p.setInputFiles('#libNewFull', pdf('아름다운나라_Full Score.pdf', FULL));
  await p.setInputFiles('#libNewPart', [pdf('대금.pdf', DAE), pdf('거문고.pdf', GEO)]);
  const nm = await p.inputValue('#libNewName'), rows = await p.$$eval('#libNewPartL li', e => e.map(x => x.textContent));
  ok(nm === '아름다운나라', '곡 이름을 총보 파일 이름에서 채움: ' + nm);
  ok(rows.length === 2 && /악기: 대금/.test(rows[0]) && /악기: 거문고/.test(rows[1]), '파트보 줄에 악기 이름 ' + JSON.stringify(rows));
  ok(/아름다운나라\/파트보\/ ← 파트보 2/.test(await p.textContent('#libNewWhere')), '올릴 곳 안내 ' + await p.textContent('#libNewWhere'));
  await p.screenshot({ path: '/tmp/pwlib3-new.png' });
  await p.click('#libNewGo');
  await p.waitForFunction(() => window.__lib().song === '아름다운나라', null, { timeout: 20000 }).catch(() => {});
  let F = headFiles();
  ok(nCommits() === 2 && F.has('README.md') && /새 곡 넣기\(총보 · 파트보 2\) · PC$/.test(lastMsg()), '커밋 2개(README 시작 + 새 곡) · ' + lastMsg());
  ok(F.get(SONG + '/아름다운나라_Full Score.pdf').equals(FULL) && F.get(SONG + '/파트보/대금.pdf').equals(DAE) && F.get(SONG + '/파트보/거문고.pdf').equals(GEO), '총보는 곡 폴더 바로 안, 파트보는 파트보/ — 내용 그대로(base64 blob)');
  let L = await p.evaluate(() => window.__lib());
  ok(L.songs.length === 1 && L.songs[0].full === '아름다운나라_Full Score.pdf' && L.songs[0].parts.slice().sort().join() === '거문고|string,대금|wind' && L.song === SONG, '목록에 곡 · 곡 페이지로 감 ' + JSON.stringify(L.songs));
  ok(await p.evaluate(() => document.getElementById('libNew').hidden) && /곡을 넣었습니다/.test(await p.textContent('#msg')), '칸 닫힘 · 알림');
  // 2. 올린 파일은 이 기기에 있어 받지 않고 열림
  const g0 = G.blobGets; await p.click('#libSong .lib-act .lib-main'); await loaded(p, '아름다운나라');
  ok(G.blobGets === g0, '올린 기기에서는 받지 않고 바로 열림(받은 blob ' + (G.blobGets - g0) + ')');
  // 3. 고쳐서 두 번 저장 → [이때로]로 첫 저장 때로
  await T(p, 'title', '첫 제목'); await waitN(3); await settle(p);
  await T(p, 'edit', 'zz', '3', { n: 3 }); await waitN(4); await settle(p);
  const fp = (await T(p, 'fps'))[0];
  let EK = await p.evaluate(() => window.__eds.id()) + '/' + fp;   // 456번: 편집본마다 '<편집본>/<지문>'
  ok(curJ().edits[EK].lines.zz['3'].n === 3 && curJ().settings[await T(p, 'key')].songTitle === '첫 제목', '두 번 저장(제목 · 음 수정)');
  await p.click('#tbLib'); await p.waitForSelector('#libSong .lib-hl li .lib-hb', { timeout: 10000 });
  const hl = await p.$$eval('#libSong .lib-hl li', e => e.map(x => x.textContent));
  ok(/지금/.test(hl[0]) && hl.length === 3 && /이때로/.test(hl[1]) && /곡 제목/.test(hl[1]), '저장 기록: 맨 위 "지금", 그 아래 [이때로] ' + JSON.stringify(hl));
  await p.screenshot({ path: '/tmp/pwlib3-hist.png' });
  await p.click('#libSong .lib-hl li:nth-child(2) .lib-hb');
  await waitN(5); await p.waitForFunction(() => /되돌렸습니다/.test(document.getElementById('msg').textContent), null, { timeout: 10000 }).catch(() => {});
  let J = curJ(), ln = await T(p, 'lines');
  ok(nCommits() === 5 && /곡 제목 저장으로 되돌림|저장으로 되돌림 · PC$/.test(lastMsg()) && !((J.edits[EK] || {}).lines || {}).zz && J.settings[await T(p, 'key')].songTitle === '첫 제목', '[이때로]: 새 커밋으로 그때 것(음 수정 없음) · ' + lastMsg());
  ok(!(ln.zz && ln.zz['3']) && /지금 화면에도/.test(await p.textContent('#msg')), '열어 둔 곡에도 바로 입힘');
  ok(dialogs.some(d => /되돌릴까요/.test(d)), '되돌리기 전 물음');
  await p.waitForFunction(() => document.querySelectorAll('#libSong .lib-hl li').length >= 4, null, { timeout: 8000 }).catch(() => {});
  ok(/되돌림/.test(await p.textContent('#libSong .lib-hl li:first-child')), '저장 기록 맨 위에 되돌림');
  await p.waitForTimeout(2500); await settle(p);
  ok(nCommits() === 5, '되돌린 뒤 쓸데없는 저장 없음 (' + nCommits() + ')');
  // 4. 같은 마디를 두 기기가 고침 → 빨간 점 · 저장 판 띠 → [그 기기 것으로 바꾸기]
  await p.click('#filesClose');
  await T(p, 'edit', 'zz', '7', { n: 'mine' }); await waitN(6); await settle(p); EK = await p.evaluate(() => window.__eds.id()) + '/' + fp;   // 되돌린 뒤라 새 편집본
  otherDevice(J2 => { J2.edits[EK].lines.zz['7'] = { n: 'other' }; J2.by = '연습실 PC'; }, SONG + ': 음 수정 1마디 · 연습실 PC');
  const c4 = nCommits(); await T(p, 'edit', 'zz', '7', { n: 'mine2' }); await waitN(c4 + 1); await settle(p);
  const cf = await T(p, 'conf');
  ok(curJ().edits[EK].lines.zz['7'].n === 'mine2' && cf && cf.n === 1 && cf.by === '연습실 PC' && /‘연습실 PC’에서도 같은 곳/.test(await p.textContent('#msg')), '같은 마디: 이 기기 것으로 저장 + 그 기기 이름 알림 ' + JSON.stringify(cf));
  ok(await p.evaluate(() => document.getElementById('libChip').classList.contains('cf')), '위 저장 표시에 빨간 점');
  await p.click('#libChip'); await p.waitForSelector('#libPop .lib-pop-cf');
  ok(/‘연습실 PC’에서도 같은 곳을 고쳤어요\(음 수정 1마디\)/.test(await p.textContent('#libPop .lib-pop-cf')), '저장 판 띠: 몇 곳 · 그 기기');
  await p.screenshot({ path: '/tmp/pwlib3-conf.png' });
  const c5 = nCommits(); await p.click('#libPop .lib-pop-cf .btn:not(.ghost)'); await waitN(c5 + 1); await settle(p);
  ln = await T(p, 'lines');
  ok(ln.zz['7'].n === 'other' && curJ().edits[EK].lines.zz['7'].n === 'other' && !(await T(p, 'conf')), '[그 기기 것으로 바꾸기]: 이 기기·보관함 모두 그 값 ' + lastMsg());
  ok(!(await p.evaluate(() => document.getElementById('libChip').classList.contains('cf'))) && !(await p.$('#libPop .lib-pop-cf')), '빨간 점 · 띠 사라짐');
  await p.keyboard.press('Escape');
  // 5. 곡 페이지 [총보·파트보 더하기] → 파트보 하나 더
  await p.click('#tbLib'); await p.waitForSelector('#libSong .lib-fadd');
  await p.click('#libSong .lib-fadd'); await p.waitForSelector('#libNew:not([hidden])');
  ok(await p.evaluate(() => document.getElementById('libNewName').disabled && document.getElementById('libNewName').value === '아름다운나라' && /에 파일 더하기/.test(document.getElementById('libNewH').textContent)), '같은 칸이 그 곡 폴더로 열림(이름 고정)');
  await p.setInputFiles('#libNewPart', [pdf('꽹과리.pdf', KK)]);
  const c6 = nCommits(); await p.click('#libNewGo'); await waitN(c6 + 1);
  await p.waitForFunction(() => window.__lib().song === '아름다운나라' && window.__lib().songs[0].parts.length === 3, null, { timeout: 10000 }).catch(() => {});
  F = headFiles(); L = await p.evaluate(() => window.__lib());
  ok(F.get(SONG + '/파트보/꽹과리.pdf') && F.get(SONG + '/파트보/꽹과리.pdf').equals(KK) && F.get(SONG + '/scoreworks.json') && /파일 더하기\(파트보 1\)/.test(lastMsg()), '파트보 더하기 커밋(곡 설정은 그대로) · ' + lastMsg());
  ok(L.songs[0].parts.includes('꽹과리|perc') && /파일을 더했습니다/.test(await p.textContent('#msg')), '곡 페이지에 꽹과리 · 알림');
  // 6. 휴대폰 크기 칸 모양
  await p.setViewportSize({ width: 390, height: 800 }); await p.click('.lib-crumb .lib-back'); await p.evaluate(() => document.getElementById('libNewBtn').click()); await p.waitForSelector('#libNew:not([hidden])');
  const wz = await p.evaluate(() => { const z = document.querySelectorAll('#libNew .lib-drop'); return [z[0].getBoundingClientRect().width, document.getElementById('libNew').scrollWidth <= document.getElementById('libNew').clientWidth + 1]; });
  ok(wz[0] > 280 && wz[1], '휴대폰: 총보·파트보 칸이 한 줄씩 · 넘침 없음 ' + JSON.stringify(wz));
  await p.screenshot({ path: '/tmp/pwlib3-phone.png' });
  ok(!errs.length, '페이지 오류 0 ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? 'FAILS ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
