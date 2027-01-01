const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 399번 시험: 보관함에 저절로 저장 — 가짜 git 저장소(ref·commit·tree·blob·contents를 메모리에 둠)로
// 고치면 곡 폴더 scoreworks.json + _보관함.json을 커밋 하나로(메시지에 바뀐 것·기기), 재생만 하면 저장 안 함, 다른 기기가 올린 것과 마디별로 합침(같은 마디는 이 기기 것 + 알림),
// ref가 그사이 바뀌면(422) 다시 받아 합침, 인터넷 없으면 기기에 둠 → 돌아오면 올림, 다시 열면 보관함 것을 입힘, 다른 곡을 열면 남은 저장을 끝냄, [단원에게 공유](공개 settings/에 묻지 않고 올림).
// 배포본(index.html)을 commst.github.io 주소로 띄움. NODE_PATH=/opt/npm-tools/node_modules node test/pwlib2.cjs
const { chromium } = require('playwright'); const fs = require('fs'); const crypto = require('crypto');
const SM = process.env.SAMPLES || __SWR + '/samples/'; const sample = pre => SM + fs.readdirSync(SM).find(f => f.startsWith(pre));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const CORS = { 'access-control-allow-origin': '*' };
const bsha = buf => crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf])).digest('hex');
// ---- 가짜 git ----
const G = { blobs: {}, trees: {}, commits: {}, head: null, n: 0, fail422: 0 };
const newTree = files => { const id = crypto.createHash('sha1').update('t' + (++G.n)).digest('hex'); for (const b of files.values()) G.blobs[bsha(b)] = b; G.trees[id] = files; return id; };
const newCommit = (tree, parent, message) => { const id = crypto.createHash('sha1').update('c' + (++G.n)).digest('hex'); G.commits[id] = { tree, parent, message, date: new Date().toISOString() }; return id; };
const headFiles = () => G.trees[G.commits[G.head].tree];
const otherDevice = (fn, msg) => { const files = new Map(headFiles()), p = '아름다운나라/scoreworks.json', J = JSON.parse(files.get(p).toString()); fn(J); files.set(p, Buffer.from(JSON.stringify(J))); G.head = newCommit(newTree(files), G.head, msg || '다른 기기'); };
const curJ = () => { const b = headFiles().get('아름다운나라/scoreworks.json'); return b ? JSON.parse(b.toString()) : null; };
const curI = () => { const b = headFiles().get('_보관함.json'); return b ? JSON.parse(b.toString()) : null; };
{ const files = new Map([['아름다운나라/아름다운나라_총보.pdf', fs.readFileSync(sample('1aeefe07'))], ['아름다운나라/파트보/아름다운나라_대금.pdf', fs.readFileSync(sample('0864d10f'))], ['연습곡/파트보/대금.pdf', fs.readFileSync(sample('0864d10f'))], ['연습곡/파트보/거문고.pdf', fs.readFileSync(sample('14f8edf6'))]]);
  G.head = newCommit(newTree(files), null, 'Add files via upload'); }
const nCommits = () => { let n = 0; for (let c = G.head; c; c = G.commits[c].parent) n++; return n; };
const lastMsg = () => G.commits[G.head].message;
const pubPuts = [];
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
  const errs = []; let mode = 'ok', slow = 0, slowHit = 0; const waitSlow = async () => { const n = slowHit, t0 = Date.now(); while (slowHit === n && Date.now() - t0 < 6000) await new Promise(r => setTimeout(r, 20)); await new Promise(r => setTimeout(r, 200)); };   // slow: 저장 마지막 단계(ref 바꾸기)를 늦춤
  const LIBAPI = 'https://api.github.com/repos/commst/scoreworks-library';
  const newPage = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(u => u.href.startsWith('https://raw.githubusercontent.com/'), r => r.fulfill({ status: 404, headers: CORS, body: '' }));
    await p.route(u => u.href.startsWith('https://api.github.com/repos/commst/scoreworks/'), r => { const q = r.request();   // 공개 저장소(단원 공유)
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT' } });
      if (q.method() === 'PUT') { pubPuts.push({ path: decodeURIComponent(new URL(q.url()).pathname), body: JSON.parse(q.postData()) }); return r.fulfill({ status: 201, headers: CORS, contentType: 'application/json', body: '{"content":{"sha":"x"}}' }); }
      return r.fulfill({ status: 404, headers: CORS, contentType: 'application/json', body: '{}' }); });
    await p.route(u => u.href.startsWith(LIBAPI), async r => {
      const q = r.request(), u = new URL(q.url()), path = decodeURIComponent(u.pathname.slice('/repos/commst/scoreworks-library'.length)), M = q.method();
      if (M === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,POST,PATCH' } });
      if (mode === 'off') return r.abort();
      if (mode === 'ro' && M !== 'GET') return r.fulfill({ status: 403, headers: CORS, contentType: 'application/json', body: '{"message":"Resource not accessible by personal access token"}' });   // 406번: 읽기만 되는 토큰
      if (mode === 'nf' && path === '') return r.fulfill({ status: 404, headers: CORS, contentType: 'application/json', body: '{"message":"Not Found"}' });
      const J = (o, st) => r.fulfill({ status: st || 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(o) }), NF = () => J({ message: 'Not Found' }, 404);
      const body = M === 'GET' ? null : JSON.parse(q.postData() || '{}');
      if (path === '') return J({ default_branch: 'dev', private: true, html_url: 'https://github.com/commst/scoreworks-library', permissions: { push: true } });
      if (path === '/git/trees/dev' && M === 'GET') { const t = [], dirs = new Set(); for (const [pth, bf] of headFiles()) { t.push({ path: pth, type: 'blob', sha: bsha(bf), size: bf.length }); const sg = pth.split('/'); for (let i = 1; i < sg.length; i++) dirs.add(sg.slice(0, i).join('/')); } for (const d of dirs) t.push({ path: d, type: 'tree', sha: 'd' }); return J({ sha: G.commits[G.head].tree, tree: t }); }
      if (path.startsWith('/git/blobs/')) { const bf = G.blobs[path.slice(11)]; return bf ? r.fulfill({ status: 200, headers: CORS, contentType: 'application/octet-stream', body: bf }) : NF(); }
      if (path === '/git/ref/heads/dev') return J({ ref: 'refs/heads/dev', object: { sha: G.head, type: 'commit' } });
      if (path.startsWith('/git/commits/') && M === 'GET') { const c = G.commits[path.slice(13)]; return c ? J({ sha: path.slice(13), tree: { sha: c.tree } }) : NF(); }
      if (path.startsWith('/contents/') && M === 'GET') { const c = G.commits[u.searchParams.get('ref')] || G.commits[G.head], bf = G.trees[c.tree].get(path.slice(10)); return bf ? J({ sha: bsha(bf), path: path.slice(10), content: bf.toString('base64'), encoding: 'base64' }) : NF(); }
      if (path === '/git/trees' && M === 'POST') { const files = new Map(G.trees[body.base_tree]); for (const e of body.tree) files.set(e.path, Buffer.from(e.content, 'utf8')); return J({ sha: newTree(files) }, 201); }
      if (path === '/git/commits' && M === 'POST') return J({ sha: newCommit(body.tree, body.parents[0], body.message) }, 201);
      if (path === '/git/refs/heads/dev' && M === 'PATCH') { if (slow) { slowHit++; await new Promise(q => setTimeout(q, slow)); } if (G.fail422 > 0) { G.fail422--; otherDevice(J2 => { J2.by = '다른 기기'; }, '다른 기기 저장'); } if (G.commits[body.sha].parent !== G.head) return J({ message: 'Update is not a fast forward' }, 422); G.head = body.sha; return J({ object: { sha: G.head } }); }
      if (path === '/commits') { const L = []; for (let c = G.head; c && L.length < 8; c = G.commits[c].parent) L.push({ sha: c, commit: { message: G.commits[c].message, author: { name: 'commst', date: G.commits[c].date } } }); return J(L); }
      return NF();
    });
    await p.route(u => u.protocol === 'https:' && !/^(cdn\.jsdelivr\.net|commst\.github\.io|api\.github\.com|raw\.githubusercontent\.com)$/.test(u.hostname), r => r.abort());
    await p.route('https://commst.github.io/scoreworks/**', r => { const f = r.request().url().split('/scoreworks/')[1].split('?')[0] || 'index.html'; const fp = __SWR + '/scoreplay/' + f; return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
    await p.addInitScript(() => { localStorage.setItem('hapju-gh-token', 'test-token'); });
    await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok'); await p.waitForTimeout(800);
    await p.evaluate(() => window.__libT.ms(1200)); return p; };
  const T = (p, fn, ...a) => p.evaluate(([f, a]) => window.__libT[f](...a), [fn, a]);
  const waitN = async (n, ms) => { const t0 = Date.now(); while (nCommits() < n && Date.now() - t0 < (ms || 15000)) await new Promise(r => setTimeout(r, 200)); return nCommits(); };
  const loaded = (p, re) => p.waitForFunction(r => /읽었습니다/.test(document.getElementById('fileInfo').textContent + document.getElementById('partsFileInfo').textContent) && !document.body.classList.contains('welcome') && new RegExp(r).test(document.getElementById('msg').textContent), re || '보관함에서', { timeout: 150000 });
  const settle = p => p.waitForFunction(() => { const s = window.__libT.st(); return !s.saving && !s.timer; }, null, { timeout: 20000 }).catch(() => {});
  // 1. 열기 → 고친 것 없으면 커밋 없음
  const p = await newPage(); await p.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 });
  await p.click('#libGrid .lib-card:has-text("아름다운나라") .lib-go'); await loaded(p); await p.waitForTimeout(2500); await settle(p);
  let st = await T(p, 'st');
  ok(nCommits() === 1 && st.chip && /저장됨/.test(st.chip), '열기만: 커밋 없음 · 위 막대 "저장됨" ' + JSON.stringify(st));
  await T(p, 'write'); await p.waitForTimeout(2500); ok(nCommits() === 1, '재생만 한 것처럼 설정 저장만 다시 함: 커밋 없음');
  // 2. 곡 제목 고침 → 커밋 하나(scoreworks.json + _보관함.json)
  await T(p, 'title', '보관함 시험'); await waitN(2); await settle(p);
  const key = await T(p, 'key'), fp = (await T(p, 'fps'))[0];
  let J = curJ(), I = curI();
  ok(nCommits() === 2 && /^아름다운나라: 곡 제목 · PC$/.test(lastMsg()), '제목 고침 → 커밋 1개 · 메시지 ' + lastMsg());
  ok(J && J.format === 'scoreworks-song' && J.settings[key] && J.settings[key].songTitle === '보관함 시험' && J.by === 'PC', 'scoreworks.json: 곡 설정(열쇠별)·저장한 기기');
  ok(I && I.songs['아름다운나라'] && I.songs['아름다운나라'].sinceShare === 1 && I.songs['아름다운나라'].by === 'PC', '_보관함.json 요약: 공유 뒤 저장 1번 ' + JSON.stringify(I && I.songs));
  // 3. 음 수정
  await T(p, 'edit', 'zz', '3', { n: 3 }); await waitN(3); await settle(p); J = curJ();
  const EK = await p.evaluate(() => window.__eds.id()) + '/' + fp;   // 456번: 편집본마다 '<편집본>/<지문>'
  ok(/음 수정 1마디/.test(lastMsg()) && J.edits[EK] && J.edits[EK].lines.zz['3'].n === 3 && J.files[fp] === '아름다운나라/아름다운나라_총보.pdf', '음 수정 → 커밋 · edits[지문] ' + lastMsg());
  // 4. 다른 기기가 다른 마디를 고친 뒤 이 기기가 고침 → 합침(둘 다 남고 이 기기에도 들어옴)
  otherDevice(J2 => { J2.edits[EK].lines.zz['5'] = { n: 5 }; J2.by = '연습실 PC'; }, '아름다운나라: 음 수정 1마디 · 연습실 PC');
  const c4 = nCommits(); await T(p, 'edit', 'zz', '7', { n: 7 }); await waitN(c4 + 1); await settle(p); J = curJ();
  let ln = await T(p, 'lines');
  ok(J.edits[EK].lines.zz['5'] && J.edits[EK].lines.zz['7'] && J.edits[EK].lines.zz['3'], '다른 기기 마디 + 이 기기 마디 모두 저장 ' + JSON.stringify(J.edits[EK].lines.zz));
  ok(ln.zz && ln.zz['5'] && ln.zz['5'].n === 5, '다른 기기가 고친 마디가 이 기기에도 들어옴');
  // 4-2. (449번) 저장하는 사이(1~3초)에 더 고친 음은 그대로 — 전에는 저장이 끝나며 옛것으로 되돌아가 사라짐. 다른 기기 것이 함께 들어와도
  for (const other of [false, true]) {
    const n0 = other ? 24 : 21, a = String(n0), b2 = String(n0 + 1); if (other) otherDevice(J2 => { J2.edits[EK].lines.zz['27'] = { n: 27 }; }, '다른 기기 27마디');
    const c0 = nCommits(); slow = 1500; await T(p, 'edit', 'zz', a, { n: n0 }); await p.waitForFunction(() => window.__libT.st().saving, null, { timeout: 8000 }); await waitSlow(); await T(p, 'edit', 'zz', b2, { n: n0 + 1 }); await waitN(c0 + 2); await settle(p); slow = 0; J = curJ(); ln = await T(p, 'lines');
    ok(ln.zz[a] && ln.zz[b2] && J.edits[EK].lines.zz[b2] && (!other || (ln.zz['27'] && J.edits[EK].lines.zz['27'])), `저장하는 사이에 고친 음이 남음${other ? '(다른 기기 것도 함께)' : ''} ${JSON.stringify(Object.keys(ln.zz))}`);
  }
  // 4-3. (449번) 다른 기기 것이 들어온 뒤 되돌리기(Ctrl+Z) — 그 마디는 지워지지 않고, 보관함에서도 남음
  if (await p.evaluate(() => !!window.__chk)) {
    await p.evaluate(() => window.__chk.push()); const c0 = nCommits(); otherDevice(J2 => { J2.edits[EK].lines.zz['31'] = { n: 31 }; }, '다른 기기 31마디'); await T(p, 'edit', 'zz', '30', { n: 30 }); await waitN(c0 + 2); await settle(p);
    await p.evaluate(() => window.__chk.undo()); await waitN(c0 + 3, 5000); await settle(p); J = curJ(); ln = await T(p, 'lines');
    ok(!ln.zz['30'] && ln.zz['31'] && J.edits[EK].lines.zz['31'] && !J.edits[EK].lines.zz['30'], '되돌리기: 내가 고친 것만 되돌아가고 다른 기기 마디는 남음 ' + JSON.stringify(Object.keys(ln.zz)));
  }
  // 5. 같은 마디를 둘 다 고침 → 이 기기 것 + 알림
  otherDevice(J2 => { J2.edits[EK].lines.zz['7'] = { n: 'other' }; }, '다른 기기 7마디');
  const c5 = nCommits(); await T(p, 'edit', 'zz', '7', { n: 'mine' }); await waitN(c5 + 1); await settle(p); J = curJ();
  ok(J.edits[EK].lines.zz['7'].n === 'mine' && /다른 기기에서도 같은 곳/.test(await p.textContent('#msg')), '같은 마디: 이 기기 것 + 알림 ' + (await p.textContent('#msg')).slice(0, 60));
  // 6. 저장하는 사이 다른 커밋(422) → 다시 받아 합쳐 저장
  G.fail422 = 1; const c6 = nCommits(); await T(p, 'edit', 'zz', '9', { n: 9 }); await waitN(c6 + 2); await settle(p); J = curJ();
  ok(nCommits() === c6 + 2 && J.edits[EK].lines.zz['9'] && /PC$/.test(lastMsg()), '그사이 다른 커밋(422): 다시 받아 합쳐 저장 ' + lastMsg());
  // 7. 인터넷 없음 → 기기에 둠 → 돌아오면 올림
  mode = 'off'; const c7 = nCommits(); await T(p, 'edit', 'zz', '11', { n: 11 });
  await p.waitForFunction(() => window.__libT.st().st === 'pend', null, { timeout: 10000 }).catch(() => {}); st = await T(p, 'st');
  ok(st.st === 'pend' && /기기에 둠/.test(st.chip) && st.sync.pend, '인터넷 없음: "기기에 둠" ' + JSON.stringify(st));
  await p.click('#libChip'); await p.waitForSelector('#libPop:not([hidden])');
  ok(/이 기기에 두었어요/.test(await p.textContent('#libPop')), '저장 판: 이 기기에 두었어요');
  await p.screenshot({ path: '/tmp/pwlib2-pend.png' });
  await p.keyboard.press('Escape');
  mode = 'ok'; await p.evaluate(() => window.dispatchEvent(new Event('online'))); await waitN(c7 + 1); await settle(p);
  st = await T(p, 'st'); J = curJ();
  ok(nCommits() === c7 + 1 && J.edits[EK].lines.zz['11'] && st.st === 'ok' && !st.sync.pend, '인터넷이 돌아오면 올림 ' + JSON.stringify(st.sync));
  // 8. 단원에게 공유(저장 판)
  await p.click('#libChip'); await p.waitForSelector('#libPop:not([hidden])');
  ok(/이번에 연 뒤 저장한 것/.test(await p.textContent('#libPop')) && /아직 단원에게 공유하지 않았어요/.test(await p.textContent('#libPop')), '저장 판: 이번에 저장한 것 · 공유 전');
  await p.screenshot({ path: '/tmp/pwlib2-pop.png' });
  const c8 = nCommits(); await p.click('#libPop .lib-pop-sh .btn'); await waitN(c8 + 1); await p.waitForTimeout(500);
  const put = pubPuts.find(x => /\/contents\/settings\/[^/]+\.json$/.test(x.path) && !/index\.json$/.test(x.path)), S = put ? JSON.parse(Buffer.from(put.body.content, 'base64').toString()) : {};
  I = curI();
  ok(S.format === 'hapju-settings' && S.key === key && S.songTitle === '보관함 시험' && S.edits && S.edits[0] && S.edits[0].lines.zz['11'] && put.body.branch === 'main', '공유: 공개 settings/<지문>.json에 설정 + 음 수정 ' + (put && put.path));
  ok(pubPuts.some(x => /settings\/index\.json$/.test(x.path)) && I.songs['아름다운나라'].sinceShare === 0 && I.songs['아름다운나라'].shared && /단원에게 공유/.test(lastMsg()), '공유: 목록·보관함 요약(공유 뒤 0)·기록');
  ok(/단원이 받는 설정은/.test(await p.textContent('#libPop')), '저장 판: 단원이 받는 설정 때');
  await p.keyboard.press('Escape');
  // 9. 곡 페이지 요약
  await p.click('#tbLib'); await p.waitForSelector('#libSong .lib-svl');
  await p.waitForFunction(() => /시험 편집본/.test(document.querySelector('#libSong .lib-svb').textContent), null, { timeout: 5000 }).catch(() => {});
  ok(/시험 편집본/.test(await p.textContent('#libSong')) && /지금과 같아요/.test(await p.textContent('#libSong .lib-share')), '곡 페이지: 저장된 것 · 공유 상태');
  ok((await p.$$eval('#libSong .lib-hl li', e => e.map(x => x.textContent))).some(t => /음 수정/.test(t)), '곡 페이지 저장 기록에 이 기기 저장');
  await p.screenshot({ path: '/tmp/pwlib2-song.png' });
  await p.click('#filesClose');
  // 10. 다른 곡을 열 때 남은 저장을 끝냄
  await T(p, 'ms', 60000); const c10 = nCommits(); await T(p, 'edit', 'zz', '13', { n: 13 });
  await p.click('#tbLib'); await p.click('.lib-crumb .lib-back'); await p.click('#libGrid .lib-card:has-text("연습곡") .lib-go'); await loaded(p, '연습곡');
  await waitN(c10 + 1); J = curJ();
  ok(J.edits[EK].lines.zz['13'] && (await p.evaluate(() => window.__lib().cur.folder)) === '연습곡', '다른 곡을 열면 앞 곡 남은 저장을 끝냄');
  // 11. 새 탭: 다른 기기가 고친 것을 열 때 입힘
  otherDevice(J2 => { J2.edits[EK].lines.zz['15'] = { n: 15 }; J2.settings[key].songTitle = '다른 기기 제목'; }, '다른 기기 15마디');
  const q = await newPage(); await q.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 });
  await q.click('#libGrid .lib-card:has-text("아름다운나라") .lib-go'); await loaded(q, '아름다운나라'); await q.waitForTimeout(1500); await settle(q);
  ln = await T(q, 'lines'); st = await T(q, 'st');
  ok(ln.zz && ln.zz['15'] && ln.zz['13'] && st.songTitle === '다른 기기 제목', '다시 열면 보관함 것(다른 기기가 고친 마디·제목)을 입힘 ' + st.songTitle);
  // 12. (406번) 읽기만 되는 토큰이면 '저장할 수 없습니다(쓰기 권한)' · 지난번 실패 번호가 남아 '인터넷 없음'을 잘못 알리지 않음
  mode = 'ro'; await T(q, 'ms', 800); await T(q, 'edit', 'zz', '17', { n: 17 });
  await q.waitForFunction(() => window.__libT.st().st === 'err', null, { timeout: 15000 }).catch(() => {});
  st = await T(q, 'st'); const tip = await q.getAttribute('#libChip', 'title');
  ok(st.st === 'err' && /저장할 수 없습니다/.test(tip) && /Read and write/.test(tip) && !/읽을 수 없습니다/.test(tip), '읽기만 되는 토큰: 쓰기 권한 알림 ' + tip);
  // 458번: 까닭 판의 단추 · GitHub에서 권한을 고치고 돌아오면 바로 다시 저장 · 새 토큰을 넣어도 바로 다시 저장(전에는 5분 뒤)
  await q.click('#libChip'); await q.waitForSelector('#libPop:not([hidden])'); const pt = await q.textContent('#libPop');
  ok(/GitHub 토큰 설정/.test(pt) && /토큰 바꾸기/.test(pt) && /Update/.test(pt), '저장 판에 [GitHub 토큰 설정]·[토큰 바꾸기]와 할 일'); await q.keyboard.press('Escape');
  await T(q, 'ms', 600000); let nc0 = nCommits();
  mode = 'ok'; await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await q.waitForFunction(() => window.__libT.st().st === 'ok', null, { timeout: 8000 }).catch(() => {});
  ok((await T(q, 'st')).st === 'ok' && nCommits() === nc0 + 1, '권한을 고치고 앱으로 돌아오면 바로 저장됨');
  mode = 'ro'; await T(q, 'ms', 800); await T(q, 'edit', 'zz', '18', { n: 18 });
  await q.waitForFunction(() => window.__libT.st().st === 'err', null, { timeout: 15000 }).catch(() => {}); await T(q, 'ms', 600000);
  await q.click('#libChip'); await q.click('#libPop .lib-pop-b button:has-text("토큰 바꾸기")'); nc0 = nCommits();
  ok(await q.isVisible('#libTokIn'), '[토큰 바꾸기] → 새 토큰 넣는 칸');
  mode = 'ok'; await q.fill('#libTokIn', 'github_pat_TESTTESTTESTTESTTEST_2'); await q.click('#libTokSave');
  await q.waitForFunction(() => window.__libT.st().st === 'ok', null, { timeout: 8000 }).catch(() => {});
  ok((await T(q, 'st')).st === 'ok' && nCommits() === nc0 + 1, '새 토큰을 넣으면 연 곡도 바로 저장됨');
  mode = 'nf'; await q.evaluate(() => { document.getElementById('filesBtn').click(); }); await q.waitForTimeout(300);
  await q.click('#libReload'); await q.waitForFunction(() => window.__lib().code === 404, null, { timeout: 10000 }).catch(() => {});
  ok((await q.evaluate(() => window.__lib().code)) === 404, '저장소를 못 찾으면 404');
  mode = 'off'; await q.click('#libReload'); await q.waitForFunction(() => !document.getElementById('libMsg').classList.contains('busy'), null, { timeout: 10000 }).catch(() => {}); await q.waitForTimeout(300);
  const lm = await q.textContent('#libMsg'), lc = await q.evaluate(() => window.__lib().code);
  ok(lc === 0 && /인터넷/.test(lm) && !/찾지 못했습니다/.test(lm), '그 뒤 인터넷이 끊기면 인터넷 알림(지난 404 이유가 남지 않음) ' + lm.slice(0, 60));
  mode = 'ok';
  ok(!errs.length, '페이지 오류 0 ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? 'FAILS ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
