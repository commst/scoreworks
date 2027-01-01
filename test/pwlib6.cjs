const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 407번 시험: 보관함에 아직 저장된 것이 없는 곡을 처음 열 때 — 단원 공유 설정(settings/<지문>.json)과 이 기기 설정 중 더 최근 것, 같은 곡 다른 파일의 공유 설정은 물어봄
// (가짜 git 저장소는 pwlib2와 같음) 배포본(index.html)을 commst.github.io 주소로 띄움. NODE_PATH=<npm-tools>/node_modules node test/pwlib6.cjs
// 공개 저장소: PUB[이름] = 공유 설정, PUBIDX = settings/index.json
//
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
const pubPuts = []; let PUB = {}, PUBIDX = null;
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
  const errs = []; let mode = 'ok';
  const LIBAPI = 'https://api.github.com/repos/commst/scoreworks-library';
  const newPage = async (cx, local) => { const p = await (cx || ctx).newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(u => u.href.startsWith('https://raw.githubusercontent.com/'), r => /settings\/index\.json/.test(r.request().url()) && PUBIDX ? r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(PUBIDX) }) : r.fulfill({ status: 404, headers: CORS, body: '' }));
    await p.route(u => u.href.startsWith('https://api.github.com/repos/commst/scoreworks/'), r => { const q = r.request();   // 공개 저장소(단원 공유)
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT' } });
      if (q.method() === 'PUT') { pubPuts.push({ path: decodeURIComponent(new URL(q.url()).pathname), body: JSON.parse(q.postData()) }); return r.fulfill({ status: 201, headers: CORS, contentType: 'application/json', body: '{"content":{"sha":"x"}}' }); }
      const m = decodeURIComponent(new URL(q.url()).pathname).match(/\/contents\/settings\/(.+)\.json$/);
      if (m && PUB[m[1]]) return r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ sha: 'p' + m[1].length, content: Buffer.from(JSON.stringify(PUB[m[1]])).toString('base64') }) });
      return r.fulfill({ status: 404, headers: CORS, contentType: 'application/json', body: '{}' }); });
    await p.route(u => u.href.startsWith(LIBAPI), r => {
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
      if (path === '/git/refs/heads/dev' && M === 'PATCH') { if (G.fail422 > 0) { G.fail422--; otherDevice(J2 => { J2.by = '다른 기기'; }, '다른 기기 저장'); } if (G.commits[body.sha].parent !== G.head) return J({ message: 'Update is not a fast forward' }, 422); G.head = body.sha; return J({ object: { sha: G.head } }); }
      if (path === '/commits') { const L = []; for (let c = G.head; c && L.length < 8; c = G.commits[c].parent) L.push({ sha: c, commit: { message: G.commits[c].message, author: { name: 'commst', date: G.commits[c].date } } }); return J(L); }
      return NF();
    });
    await p.route(u => u.protocol === 'https:' && !/^(cdn\.jsdelivr\.net|commst\.github\.io|api\.github\.com|raw\.githubusercontent\.com)$/.test(u.hostname), r => r.abort());
    await p.route('https://commst.github.io/scoreworks/**', r => { const f = r.request().url().split('/scoreworks/')[1].split('?')[0] || 'index.html'; const fp = __SWR + '/scoreplay/' + f; return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
    await p.addInitScript(L => { localStorage.setItem('hapju-gh-token', 'test-token'); if (L) localStorage.setItem('hapju-settings:' + L.key, JSON.stringify(L.S)); }, local || null);
    await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok'); await p.waitForTimeout(800);
    await p.evaluate(() => window.__libT.ms(1200)); return p; };

  const T = (p, fn, ...a) => p.evaluate(([f, a]) => window.__libT[f](...a), [fn, a]);
  const waitN = async (n, ms) => { const t0 = Date.now(); while (nCommits() < n && Date.now() - t0 < (ms || 15000)) await new Promise(r => setTimeout(r, 200)); return nCommits(); };
  const loaded = p => p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome') && (/보관함에서/.test(document.getElementById('msg').textContent) || !document.getElementById('ghOffer').hidden), null, { timeout: 60000 });
  const settle = p => p.waitForFunction(() => { const s = window.__libT.st(); return !s.saving && !s.timer; }, null, { timeout: 20000 }).catch(() => {});
  const H0 = G.head, fresh = () => b.newContext({ viewport: { width: 1280, height: 860 } });
  const open = async (cx, local) => { G.head = H0; const p = await newPage(cx, local); await p.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 });
    await p.click('#libGrid .lib-card:has-text("아름다운나라") .lib-go'); await loaded(p); await p.waitForTimeout(2000); await settle(p); return p; };
  // 0. 열쇠·설정 모양 알아내기(공유 설정 없음, 이 기기 설정 없음 → 커밋 없음)
  let p = await open(ctx); const K = await T(p, 'key'); await T(p, 'write'); await p.waitForTimeout(1500);
  const base = await p.evaluate(k => JSON.parse(localStorage.getItem('hapju-settings:' + k)), K);
  ok(!!K && base && base.format === 'hapju-settings' && nCommits() === 1, '공유 설정·이 기기 설정 없음: 그대로 열고 커밋 없음');
  await p.close();
  const sharedS = (title, saved) => Object.assign({}, base, { songTitle: title, saved, key: K, edits: [] });
  // 1. 이 기기 설정 없음 + 같은 PDF 공유 설정 → 입힘 · 보관함 첫 저장
  PUB = { [K]: sharedS('공유 제목', '2026-12-01T00:00:00.000Z') };
  let cx = await fresh(); p = await open(cx); await waitN(2); await settle(p);
  let st = await T(p, 'st'), msg = await p.textContent('#msg'), J = curJ();
  ok(st.songTitle === '공유 제목' && /단원 공유 설정/.test(msg) && J && J.settings[K].songTitle === '공유 제목', '이 기기 설정 없음: 공유 설정을 입히고 보관함에 저장 · ' + msg.slice(0, 70));
  await cx.close();
  // 2. 이 기기 설정이 더 오래됨 → 공유 설정(더 최근)
  cx = await fresh(); p = await open(cx, { key: K, S: Object.assign({}, base, { songTitle: '로컬 제목', saved: '2026-06-01T00:00:00.000Z' }) }); await waitN(2); await settle(p);
  st = await T(p, 'st'); msg = await p.textContent('#msg'); J = curJ();
  ok(st.songTitle === '공유 제목' && /이 기기 설정보다 최근/.test(msg) && J && J.settings[K].songTitle === '공유 제목', '이 기기 설정이 오래됨: 더 최근인 공유 설정 · ' + st.songTitle + ' · ' + msg.slice(0, 80));
  await cx.close();
  // 3. 이 기기 설정이 더 최근 → 이 기기 것
  cx = await fresh(); p = await open(cx, { key: K, S: Object.assign({}, base, { songTitle: '로컬 제목', saved: '2026-12-20T00:00:00.000Z' }) }); await waitN(2); await settle(p);
  st = await T(p, 'st'); msg = await p.textContent('#msg'); J = curJ();
  ok(st.songTitle === '로컬 제목' && /이 기기 설정이 단원 공유 설정/.test(msg) && J && J.settings[K].songTitle === '로컬 제목', '이 기기 설정이 더 최근: 이 기기 것 · ' + st.songTitle + ' · ' + msg.slice(0, 80));
  await cx.close();
  // 4. 같은 PDF 공유 설정은 없고 같은 곡 다른 파일로 올린 것 → 물어봄 → [불러오기]면 입히고 보관함에 저장
  PUB = { 'other-file': Object.assign(sharedS('다른 파일 제목', '2026-11-01T00:00:00.000Z'), { key: 'other-file', file: '아름다운나라 예전.pdf' }) };
  PUBIDX = { 'other-file': { title: '아름다운나라', file: '아름다운나라 예전.pdf', saved: '2026-11-01T00:00:00.000Z' } };
  cx = await fresh(); p = await open(cx);
  await p.waitForSelector('#ghOffer:not([hidden])', { timeout: 8000 }).catch(() => {});
  const offer = await p.evaluate(() => !document.getElementById('ghOffer').hidden && document.getElementById('ghOfferText').textContent);
  ok(!!offer && /같은 곡의 다른 파일/.test(offer) && /아름다운나라 예전/.test(offer) && nCommits() === 1, '다른 파일 공유 설정: 묻기만(아직 안 바꿈·커밋 없음) · ' + String(offer).slice(0, 60));
  ok(await p.evaluate(() => { const m = document.getElementById('msg'), o = document.getElementById('ghOffer').getBoundingClientRect(); if (!m || m.hidden || !m.textContent.trim() || getComputedStyle(m).display === 'none') return true; const r = m.getBoundingClientRect(); return !(r.right > o.left && r.left < o.right && r.bottom > o.top && r.top < o.bottom); }), '묻는 띠를 알림이 덮지 않음');
  await p.screenshot({ path: '/tmp/pwlib6-offer.png' });
  await p.click('#ghOfferOk'); await waitN(2); await settle(p);
  st = await T(p, 'st'); J = curJ();
  ok(st.songTitle === '다른 파일 제목' && J && J.settings[K] && J.settings[K].songTitle === '다른 파일 제목', '[불러오기] → 입히고 보관함에 저장 · ' + st.songTitle);
  await cx.close();
  // 5. 보관함 밖(이 기기에서 열기)처럼 보관함에 저장된 것이 이미 있으면 공유 설정은 보지 않음
  PUB = { [K]: sharedS('공유 제목 2', '2026-12-27T00:00:00.000Z') }; PUBIDX = null;
  const Hs = G.head; cx = await fresh(); const q = await newPage(cx); G.head = Hs;
  await q.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 }); await q.click('#libGrid .lib-card:has-text("아름다운나라") .lib-go'); await loaded(q); await q.waitForTimeout(2000); await settle(q);
  st = await T(q, 'st');
  ok(st.songTitle === '다른 파일 제목', '보관함에 저장된 것이 있으면 그것(공유 설정은 [단원에게 공유] 때만) · ' + st.songTitle);
  await cx.close();
  ok(!errs.length, '페이지 오류 0 ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? 'FAILS ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
