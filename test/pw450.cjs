const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 450번 시험: 저장·보관함 깊은 점검 — 가짜 git 저장소 하나를 기기 두 대(브라우저 문맥 둘)가 함께 씀. 묶음 넷을 따로 돌림(함께 돌리면 1분 안):
//   for g in 1 2 3 4; do NODE_PATH=/opt/npm-tools/node_modules node test/pw450.cjs $g & done; wait        (APP=다른 index.html 로 예전 판을 시험)
// 1 둘째 기기(처음 여는 기기에서 받은 마디를 이어 고침 · 서로 다른 설정 칸 · 메모)  2 인터넷 없이 열기 · 지난 목록 · 총보만/함께 열기
// 3 저장하는 사이 다른 곡 · 보관함 밖에서 고친 음 · 저절로 저장 끔 · 폴더 이름 바꿈 · 저장 공간 꽉 참 · 요약 파일 깨짐  4 공유 설정 물음 · 다시 공유
const { chromium } = require('playwright'); const fs = require('fs'); const crypto = require('crypto');
const APP = process.env.APP || __SWR + '/scoreplay/index.html', GR = process.argv[2] || '1';
const SM = process.env.SAMPLES || __SWR + '/samples/'; const sample = pre => fs.readFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + `[${GR}] ` + m); if (!c) fails++; };
const CORS = { 'access-control-allow-origin': '*' }, sleep = ms => new Promise(r => setTimeout(r, ms));
const bsha = buf => crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf])).digest('hex');
// ---- 가짜 git ----
const G = { blobs: {}, trees: {}, commits: {}, head: null, n: 0 };
const newTree = files => { const id = crypto.createHash('sha1').update('t' + (++G.n)).digest('hex'); for (const b of files.values()) G.blobs[bsha(b)] = b; G.trees[id] = files; return id; };
const newCommit = (tree, parent, message) => { const id = crypto.createHash('sha1').update('c' + (++G.n)).digest('hex'); G.commits[id] = { tree, parent, message, date: new Date().toISOString() }; return id; };
const headFiles = () => G.trees[G.commits[G.head].tree];
const push = (fn, msg) => { const files = new Map(headFiles()); fn(files); G.head = newCommit(newTree(files), G.head, msg || '손으로'); };
const SONG = '아름다운나라', OTHER = '연습곡';
const jOf = f => { const b = headFiles().get(f + '/scoreworks.json'); return b ? JSON.parse(b.toString()) : null; };
const idx = () => { const b = headFiles().get('_보관함.json'); return b ? JSON.parse(b.toString()) : null; };
const edit = (fn, by, f = SONG) => push(files => { const J = jOf(f); fn(J); J.by = by; J.saved = new Date().toISOString(); files.set(f + '/scoreworks.json', Buffer.from(JSON.stringify(J, null, 1))); }, by);
const nCommits = () => { let n = 0; for (let c = G.head; c; c = G.commits[c].parent) n++; return n; };
const msgs = n => { const L = []; for (let c = G.head; c && L.length < n; c = G.commits[c].parent) L.push(G.commits[c].message); return L; };
G.head = newCommit(newTree(new Map([[SONG + '/아름다운나라_총보.pdf', sample('1aeefe07')], [SONG + '/파트보/아름다운나라_대금.pdf', sample('0864d10f')], [OTHER + '/파트보/대금 연습.pdf', sample('5a982309')], [OTHER + '/파트보/거문고 연습.pdf', sample('14f8edf6')]])), null, 'Add files via upload');
const pub = {};   // 공개 저장소 settings/
const LIBAPI = 'https://api.github.com/repos/commst/scoreworks-library', PUBAPI = 'https://api.github.com/repos/commst/scoreworks/';
(async () => { const b = await chromium.launch(); const errs = [];
  // 기기 하나: net = 'ok' | 'off'(API 끊김), slowRef = ref 바꾸기 늦춤(ms), slowTree = 목록 늦춤, slowJson = 곡 설정 받기 늦춤, big = 1MB 넘는 파일처럼(contents가 내용을 비움)
  const device = async (name, tok = true) => {
    const D = { name, net: 'ok', slowRef: 0, slowTree: 0, slowJson: 0, big: false, refHits: 0 };
    D.ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
    await D.ctx.addInitScript(([n, tok]) => { if (tok) localStorage.setItem('hapju-gh-token', 'test-token-0123456789'); localStorage.setItem('hapju-lib-device', n); }, [name, tok]);
    const R = (u, h) => D.ctx.route(u, h);
    await R('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await R(u => u.href.startsWith('https://raw.githubusercontent.com/'), r => { if (D.net === 'off') return r.abort(); const p = decodeURIComponent(new URL(r.request().url()).pathname.split('/main/')[1] || ''); return pub[p] ? r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: pub[p] }) : r.fulfill({ status: 404, headers: CORS, body: '' }); });
    await R(u => u.href.startsWith(PUBAPI), r => { const q = r.request(); if (D.net === 'off') return r.abort();
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT' } });
      const p = decodeURIComponent(new URL(q.url()).pathname).split('/contents/')[1], raw = /raw/.test(q.headers().accept || '');
      if (q.method() === 'PUT') { pub[p] = Buffer.from(JSON.parse(q.postData()).content, 'base64').toString('utf8'); return r.fulfill({ status: 201, headers: CORS, contentType: 'application/json', body: '{"content":{"sha":"x"}}' }); }
      const bl = decodeURIComponent(new URL(q.url()).pathname).split('/git/blobs/')[1]; if (bl) { const t = Object.values(pub).find(t => bsha(Buffer.from(t)) === bl); return t ? r.fulfill({ status: 200, headers: CORS, body: t }) : r.fulfill({ status: 404, headers: CORS, body: '{}' }); }
      if (!pub[p]) return r.fulfill({ status: 404, headers: CORS, contentType: 'application/json', body: '{}' });
      if (raw) return r.fulfill({ status: 200, headers: CORS, body: pub[p] });
      return r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ sha: bsha(Buffer.from(pub[p])), content: D.big ? '' : Buffer.from(pub[p]).toString('base64'), encoding: D.big ? 'none' : 'base64' }) }); });
    await R(u => u.href.startsWith(LIBAPI), async r => { const q = r.request(), u = new URL(q.url()), path = decodeURIComponent(u.pathname.slice('/repos/commst/scoreworks-library'.length)), M = q.method();
      if (M === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,POST,PATCH' } });
      if (D.net === 'off') return r.abort();
      const J = (o, st) => r.fulfill({ status: st || 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(o) }).catch(() => {}), NF = () => J({ message: 'Not Found' }, 404), body = M === 'GET' ? null : JSON.parse(q.postData() || '{}');
      if (path === '') return J({ default_branch: 'dev', private: true, html_url: 'https://github.com/commst/scoreworks-library', permissions: { push: true } });
      if (path === '/git/trees/dev') { if (D.slowTree) await sleep(D.slowTree); const t = []; for (const [pth, bf] of headFiles()) t.push({ path: pth, type: 'blob', sha: bsha(bf), size: bf.length }); return J({ sha: 'x', tree: t }); }
      if (path.startsWith('/git/blobs/')) { const bf = G.blobs[path.slice(11)]; if (bf && bf.length < 60000 && D.slowJson) await sleep(D.slowJson); return bf ? r.fulfill({ status: 200, headers: CORS, contentType: 'application/octet-stream', body: bf }).catch(() => {}) : NF(); }
      if (path === '/git/ref/heads/dev') return J({ object: { sha: G.head } });
      if (path.startsWith('/git/ref')  && M === 'GET') return NF();
      if (path.startsWith('/git/commits/') && M === 'GET') { const c = G.commits[path.slice(13)]; return c ? J({ sha: path.slice(13), tree: { sha: c.tree } }) : NF(); }
      if (path.startsWith('/contents/') && M === 'GET') { const c = G.commits[u.searchParams.get('ref')] || G.commits[G.head], bf = G.trees[c.tree].get(path.slice(10)); return bf ? J({ sha: bsha(bf), path: path.slice(10), content: '', encoding: 'none' }) : NF(); }
      if (path === '/git/trees' && M === 'POST') { const files = new Map(G.trees[body.base_tree]); for (const e of body.tree) files.set(e.path, Buffer.from(e.content, 'utf8')); return J({ sha: newTree(files) }, 201); }
      if (path === '/git/commits' && M === 'POST') return D.net === 'nocommit' ? J({ message: 'x' }, 500) : J({ sha: newCommit(body.tree, body.parents[0], body.message) }, 201);
      if (path === '/git/refs/heads/dev' && M === 'PATCH') { D.refHits++; if (D.slowRef) await sleep(D.slowRef); if (G.commits[body.sha].parent !== G.head) return J({ message: 'Update is not a fast forward' }, 422); G.head = body.sha; return J({ object: { sha: G.head } }); }
      if (path === '/commits') { const L = []; for (let c = G.head; c && L.length < 8; c = G.commits[c].parent) L.push({ sha: c, commit: { message: G.commits[c].message, author: { name: 'commst', date: G.commits[c].date } } }); return J(L); }
      return NF(); });
    await R(u => u.protocol === 'https:' && !/^(cdn\.jsdelivr\.net|commst\.github\.io|api\.github\.com|raw\.githubusercontent\.com)$/.test(u.hostname), r => r.abort());
    await R(u => u.hostname === 'cdn.jsdelivr.net' && !/pdfjs-dist/.test(u.pathname), r => r.abort());
    await R('https://commst.github.io/scoreworks/**', r => { const f = r.request().url().split('/scoreworks/')[1].split('?')[0].split('#')[0] || 'index.html'; const fp = f === 'index.html' ? APP : __SWR + '/scoreplay/' + f; return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
    D.page = async (wait = true) => { const p = D.p = await D.ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e.message)); D.dlg = []; p.on('dialog', d => { D.dlg.push(d.message()); d.accept().catch(() => {}); });
      await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok'); await p.evaluate(() => window.__libT.ms(700));
      if (tok && wait) await p.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 }).catch(() => {}); return p; };
    D.reload = async () => { await D.p.close(); return D.page(); };
    D.T = (fn, ...a) => D.p.evaluate(([f, a]) => window.__libT[f](...a), [fn, a]);
    D.loaded = (f = SONG) => D.p.waitForFunction(f => { const L = window.__lib(); return L.cur && L.cur.folder === f && L.cur.core0 != null && !window.__pa.loading(); }, f, { timeout: 90000 });
    D.settle = async () => { for (let i = 0; i < 2; i++) { await D.p.waitForFunction(() => { const s = window.__libT.st(); return !s.saving && !s.timer; }, null, { timeout: 15000 }).catch(() => {}); await sleep(150); } };
    D.open = async (f = SONG) => { await D.p.evaluate(f => { [...document.querySelectorAll('#libGrid .lib-card')].find(c => c.querySelector('.lib-t').textContent === f || c.textContent.includes(f)).querySelector('.lib-go').click(); }, f); await D.loaded(f); await sleep(300); await D.settle(); };
    D.home = async () => { await D.p.evaluate(() => { document.getElementById('tbLib').click(); }); await sleep(100); await D.p.evaluate(() => { const b = document.querySelector('.lib-crumb .lib-back'); if (b) b.click(); }); await sleep(100); };
    // 진짜 음 수정(앱의 setEdit): 선율 줄 k번째 '음이 둘 넘는 마디'의 ord번째 음을 up만큼
    D.note = (nth, ord, up) => D.p.evaluate(([nth, ord, up]) => { const S = window.__pa.state, k = String(S.lineIds.map(id => window.__pa.cfgKey(id)).find(k => S.lineCfg[k].role === 'melody')), C = window.__chk; let n = 0;
      for (let bi = 0; bi < S.bars.length; bi++) { const L = C.raw(k, bi); if (L.length < 2 || !L[0].midis || !L[1].midis) continue; if (n++ < nth) continue; C.setEdit(k, bi, 'R', ord, L[ord], { m: [L[ord].midis[0] + up] }); return { k, bi, sk: Object.keys(window.__libT.lines() || {}) }; } }, [nth, ord, up]);
    D.setCfg = (name, v) => D.p.evaluate(([n, v]) => { const S = window.__pa.state, k = Object.keys(S.lineCfg)[0]; S.lineCfg[k][n] = v; window.__libT.write(); }, [name, v]);
    return D; };
  const bars = (J, fp) => { const o = {}; for (const [lk, L] of Object.entries((((J || {}).edits || {})[fp] || {}).lines || {})) for (const [bi, B] of Object.entries(L)) o[bi] = Object.keys(B).sort().join(','); return o; };
  const settingOf = J => Object.values((J || {}).settings || {})[0] || {};

  if (GR === '1') {
    const A = await device('PC'); await A.page(); await A.open(); const fp = (await A.T('fps'))[0];
    const r = await A.note(0, 0, 1); await sleep(300); await A.settle(); ok(bars(jOf(SONG), fp)[r.bi] === 'R|0', '첫 기기: 음 하나 고침 → 보관함 ' + JSON.stringify(bars(jOf(SONG), fp)));
    // 처음 여는 둘째 기기: 받은 마디를 이어서 고침
    const B = await device('아이패드'); await B.page(); await B.open(); await sleep(500); await B.settle();
    await B.note(0, 1, 2); await sleep(300); await B.settle(); await sleep(900); await B.settle();
    ok(bars(jOf(SONG), fp)[r.bi] === 'R|0,R|1', '처음 연 둘째 기기: 받은 마디를 이어서 고친 것이 보관함에 올라감 ' + JSON.stringify(bars(jOf(SONG), fp)));
    await B.reload(); await B.open(); const ln = await B.T('lines'); ok(Object.values(ln)[0] && Object.keys(Object.values(ln)[0][r.bi] || {}).length === 2, '다시 열어도 고친 음이 남음 ' + JSON.stringify(ln).slice(0, 160));
    // 서로 다른 칸: 둘째 기기는 메모, 첫 기기(예전 것을 연 채)는 곡 제목
    await A.settle(); await B.p.evaluate(() => window.__memo.set(3, '여기서 숨')); await sleep(1100); await B.settle();
    const c0 = nCommits(); await A.T('title', '새 제목'); await sleep(1100); await A.settle(); await sleep(600); await A.settle();
    let S = settingOf(jOf(SONG)); ok(S.songTitle === '새 제목' && Object.values(S.memos || {}).some(m => m.t === '여기서 숨'), '두 기기가 서로 다른 칸(메모·제목)을 고치면 둘 다 남음 · 제목 ' + S.songTitle + ' · 메모 ' + Object.keys(S.memos || {}).length);
    ok((await A.p.evaluate(() => window.__memo.list().map(m => m.t))).includes('여기서 숨'), '다른 기기 메모가 이 기기 화면에도 들어옴'); ok(!(await A.T('conf')), '겹침 아님(다른 칸)');
    // 두 기기가 다른 메모를 씀
    await A.p.evaluate(() => window.__memo.set(5, 'PC 메모')); await sleep(1100); await A.settle(); await B.p.evaluate(() => window.__memo.set(8, '패드 메모')); await sleep(1100); await B.settle(); await sleep(600); await B.settle();
    S = settingOf(jOf(SONG)); ok(['여기서 숨', 'PC 메모', '패드 메모'].every(t => Object.values(S.memos || {}).some(m => m.t === t)) && (await B.p.evaluate(() => window.__memo.list().length)) === 3, '두 기기가 다른 마디에 쓴 메모가 모두 남음 ' + Object.values(S.memos || {}).map(m => m.t).join(' / '));
    // 서로 다른 악기 줄
    const ks = await A.p.evaluate(() => Object.keys(window.__pa.state.lineCfg).slice(0, 2)); await A.p.evaluate(k => { window.__pa.state.lineCfg[k].vol = 0.5; window.__libT.write(); }, ks[0]); await sleep(300); await A.settle();
    await B.p.evaluate(k => { window.__pa.state.lineCfg[k].vol = 0.7; window.__libT.write(); }, ks[1]); await sleep(300); await B.settle(); await sleep(600); await B.settle(); S = settingOf(jOf(SONG)); const vs = Object.values(S.lines).map(l => l.vol);
    ok(vs.includes(0.5) && vs.includes(0.7), '두 기기가 다른 악기의 음량을 바꾸면 둘 다 남음 ' + vs.slice(0, 4).join(','));
    // 같은 칸: 겹침 알림 → [그 기기 것으로]
    await A.settle(); await A.T('title', '제목 A'); await sleep(1100); await A.settle(); await B.T('title', '제목 B'); await sleep(1100); await B.settle(); const cf = await B.T('conf');
    ok(cf && settingOf(jOf(SONG)).songTitle === '제목 B', '같은 칸: 이 기기 것 + 겹침 표시 ' + JSON.stringify(cf)); await B.T('take'); await sleep(500); await B.settle(); S = settingOf(jOf(SONG));
    ok(S.songTitle === '제목 A' && Object.values(S.memos || {}).length === 3 && Object.values(S.lines).some(l => l.vol === 0.7), '[그 기기 것으로]: 겹친 칸만 바뀜 · ' + S.songTitle);
  }
  if (GR === '2') {
    const A = await device('태블릿'); await A.page(); await A.open(); const fp = (await A.T('fps'))[0]; const r = await A.note(0, 0, 1); await sleep(300); await A.settle(); await A.T('title', '처음 제목'); await sleep(1100); await A.settle();
    const lk = Object.keys(jOf(SONG).edits[fp].lines)[0], rec = JSON.parse(JSON.stringify(jOf(SONG).edits[fp].lines[lk][r.bi]));
    // 다른 기기가 고친 뒤, 이 기기는 인터넷 없이 열었다가 다시 이어짐
    edit(J => { J.edits[fp].lines[lk][r.bi]['R|0'].m = [rec['R|0'].m[0] + 5]; J.edits[fp].lines[lk][r.bi + 40] = { ok: 1 }; Object.values(J.settings)[0].songTitle = 'PC 제목'; }, 'PC');
    A.net = 'off'; await A.reload(); await A.open(); await A.p.evaluate(() => document.getElementById('playBtn') && 0); await A.T('write'); await sleep(1000); await A.settle();
    ok((await A.p.evaluate(() => window.__pa.state.title)) === '처음 제목' && !(await A.T('st')).sync.pend, '인터넷 없이 열기: 이 기기 것으로 열리고 고친 것 없음 ' + JSON.stringify((await A.T('st')).sync));
    const c0 = nCommits(); A.net = 'ok'; await A.p.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(2500); await A.settle();
    let J = jOf(SONG), ln = await A.T('lines'); ok(J.edits[fp].lines[lk][r.bi]['R|0'].m[0] === rec['R|0'].m[0] + 5 && settingOf(J).songTitle === 'PC 제목', '다시 이어짐: 다른 기기가 고친 음·제목을 옛것으로 덮지 않음 ' + settingOf(J).songTitle + ' · 커밋 +' + (nCommits() - c0));
    ok(ln[lk] && ln[lk][r.bi]['R|0'].m[0] === rec['R|0'].m[0] + 5 && (await A.p.evaluate(() => window.__pa.state.title)) === 'PC 제목', '다시 이어짐: 다른 기기가 고친 것이 화면에 들어옴');
    // 인터넷 없이 열어 한 마디 고침 + 그사이 다른 기기가 다른 마디
    A.net = 'off'; await A.reload(); await A.open(); edit(J => { J.edits[fp].lines[lk][r.bi + 41] = { ok: 1 }; delete J.edits[fp].lines[lk][r.bi + 40]; Object.values(J.settings)[0].songTitle = 'PC 제목 2'; }, 'PC');
    const r2 = await A.note(1, 0, 1); await sleep(1200); A.net = 'ok'; await A.p.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(2500); await A.settle(); await sleep(500); await A.settle(); J = jOf(SONG);
    ok(J.edits[fp].lines[lk][r2.bi] && J.edits[fp].lines[lk][r.bi + 41] && !J.edits[fp].lines[lk][r.bi + 40] && settingOf(J).songTitle === 'PC 제목 2', '인터넷 없이 고친 마디 + 다른 기기 것: 모두 남고, 다른 기기가 지운 것은 되살아나지 않음 ' + Object.keys(J.edits[fp].lines[lk]) + ' ' + settingOf(J).songTitle);
    // 화면을 열자마자(목록을 받는 중) 지난 목록으로 열기
    await A.reload(); await A.open(); const r3 = await A.note(2, 0, 1); await sleep(300); await A.settle(); ok(!!jOf(SONG).edits[fp].lines[lk][r3.bi], '한 마디 더 고침 → 보관함'); await A.p.close(); A.slowTree = 6000; await A.page(); await A.open(); ln = await A.T('lines');
    ok(ln[lk] && ln[lk][r3.bi], '목록을 받기 전에 바로 열어도 방금 고친 것이 그대로 보임 ' + Object.keys(ln[lk] || {})); A.slowTree = 0; await sleep(300);
    // 여는 사이(곡 설정을 받는 동안) 고친 음
    await A.p.close(); await A.page(); edit(J => { J.edits[fp].lines[lk][r.bi + 42] = { ok: 1 }; }, 'PC'); await sleep(3200); A.slowJson = 2500;
    await A.p.evaluate(f => { [...document.querySelectorAll('#libGrid .lib-card')].find(c => c.textContent.includes(f)).querySelector('.lib-go').click(); }, SONG); await A.p.waitForFunction(() => window.__lib().cur && !window.__pa.loading() && window.__pa.state.bars.length > 20, null, { timeout: 60000 });
    const r4 = await A.note(3, 0, 1); await A.loaded(); A.slowJson = 0; await sleep(1200); await A.settle(); ln = await A.T('lines'); J = jOf(SONG);
    ok(r4 && ln[lk][r4.bi] && ln[lk][r.bi + 42] && J.edits[fp].lines[lk][r4.bi] && J.edits[fp].lines[lk][r.bi + 42], '여는 사이에 고친 음도 남고 다른 기기 것도 들어옴 ' + Object.keys(ln[lk] || {}));
    // 총보만 ↔ 총보+파트보
    await A.reload(); await A.p.evaluate(f => localStorage.setItem('hapju-lib-picks', JSON.stringify({ [f]: ['아름다운나라_대금.pdf'] })), SONG); await A.reload(); await A.open();
    const pk = await A.p.evaluate(() => { const S = window.__pa.state, l = S.lineList.find(l => l.sourceScore); const k = window.__pa.cfgKey(l.id); S.lineCfg[k].vol = 0.33; S.lineCfg[k].rename = '내 대금'; window.__libT.write(); return [...S.mute].includes(k); });
    await sleep(300); await A.settle(); ok(pk && Object.values(settingOf(jOf(SONG)).lines).some(l => l.vol === 0.33), '함께 연 파트보의 음량 → 보관함');
    await A.p.evaluate(f => localStorage.setItem('hapju-lib-picks', '{}')); await A.reload(); await A.open(); const c1 = nCommits(); await A.T('write'); await sleep(1100); await A.settle();
    ok(nCommits() === c1, '총보만 열고 재생만: 저장하지 않음 ' + (nCommits() > c1 ? msgs(1)[0] : '')); await A.T('title', '총보만'); await sleep(1100); await A.settle();
    ok(settingOf(jOf(SONG)).songTitle === '총보만' && Object.values(settingOf(jOf(SONG)).lines).some(l => l.vol === 0.33 && l.rename === '내 대금'), '총보만 열고 고쳐도 파트보에 정해 둔 음량·이름이 남음');
    // 함께 연 파트보: 새로 고침 뒤에도 소리 끔
    await A.p.evaluate(f => localStorage.setItem('hapju-lib-picks', JSON.stringify({ [f]: ['아름다운나라_대금.pdf'] })), SONG); await A.reload(); await A.open(); await sleep(900); await A.p.reload(); await A.p.waitForFunction(() => window.__appReady === 'ok'); await A.loaded(); await sleep(300);
    const mu = await A.p.evaluate(() => { const S = window.__pa.state, L = S.lineList.filter(l => l.sourceScore); return { n: L.length, m: L.filter(l => S.mute.has(window.__pa.cfgKey(l.id))).length, v: L.map(l => S.lineCfg[window.__pa.cfgKey(l.id)].vol) }; });
    ok(mu.n === 1 && mu.m === 1 && mu.v[0] === 0.33, '화면이 다시 열려도 함께 연 파트보는 소리를 끈 채(총보 소리와 겹치지 않음) ' + JSON.stringify(mu));
  }
  if (GR === '3') {
    const A = await device('PC'); await A.page(); await A.open(); const fp = (await A.T('fps'))[0]; const r = await A.note(0, 0, 1); await sleep(300); await A.settle(); const lk = Object.keys(jOf(SONG).edits[fp].lines)[0];
    // 저장하는 사이 한 번 더 고치고 바로 다른 곡을 엶
    await A.home(); A.slowRef = 2500; const h0 = A.refHits; await A.note(1, 0, 1); await A.p.waitForFunction(() => window.__libT.st().saving, null, { timeout: 8000 }); while (A.refHits === h0) await sleep(30); const r2 = await A.note(2, 0, 1);
    await A.open(OTHER); A.slowRef = 0; await sleep(3500); await A.settle(); let J = jOf(SONG);
    ok(J.edits[fp].lines[lk][r2.bi], '저장하는 사이 고치고 바로 다른 곡: 마지막에 고친 음도 보관함에 ' + Object.keys(J.edits[fp].lines[lk]));
    ok(!Object.keys(J.settings).some(k => /^parts:/.test(k)) && Object.keys(J.settings).length === 1, '다른 곡 설정이 앞 곡 폴더에 섞이지 않음 ' + Object.keys(J.settings).join(' '));
    await A.home(); await A.open(); ok((await A.T('lines'))[lk][r2.bi], '앞 곡을 다시 열면 고친 음이 그대로');
    // 보관함 밖에서(다른 묶음으로) 같은 파일을 고침 → 보관함에서 열 때 사라지지 않음
    await A.p.evaluate(fp => { const k = 'hapju-edits:' + fp, E = JSON.parse(localStorage.getItem(k)); const L = Object.keys(E.lines)[0]; E.lines[L]['50'] = { ok: 1 }; E.updated = new Date().toISOString(); localStorage.setItem(k, JSON.stringify(E)); }, fp);
    edit(J => { J.edits[fp].lines[lk]['51'] = { ok: 1 }; }, '아이패드'); await A.reload(); await A.open(); await sleep(600); await A.settle(); J = jOf(SONG); let ln = await A.T('lines');
    ok(ln[lk]['50'] && ln[lk]['51'] && J.edits[fp].lines[lk]['50'] && J.edits[fp].lines[lk]['51'], '보관함 밖에서 고친 음: 열 때 지워지지 않고 합쳐 올림 ' + Object.keys(ln[lk]));
    // 저절로 저장 끔
    await A.p.evaluate(() => localStorage.setItem('hapju-lib-auto', 'off')); let c0 = nCommits(); await A.note(3, 0, 1); await sleep(1000);
    await A.p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; }); await sleep(900); await A.settle();
    ok(nCommits() === c0, '저절로 저장을 끄면 화면이 가려질 때도 올리지 않음'); await A.home(); await A.open(OTHER); await sleep(900); ok(nCommits() === c0, '저절로 저장을 끄면 다른 곡을 열 때도 올리지 않음'); await A.home(); await A.open(); await sleep(900); const st = await A.T('st');
    ok(nCommits() === c0 && st.sync.pend && st.st === 'wait', '다시 열어도 올리지 않고 고친 것은 남음 ' + JSON.stringify([st.st, st.sync.pend])); await A.p.evaluate(() => { document.getElementById('libChip').click(); }); await A.p.evaluate(() => { [...document.querySelectorAll('#libPop .btn')].find(b => /지금 저장/.test(b.textContent)).click(); }); await sleep(900); await A.settle();
    ok(nCommits() === c0 + 1 && !(await A.T('st')).sync.pend, '[지금 저장]을 누르면 올림'); await A.p.evaluate(() => { localStorage.removeItem('hapju-lib-auto'); document.getElementById('libChip').click(); });
    // 저장 실패가 '공유 전' 수를 늘리지 않음
    const s0 = idx().songs[SONG].sinceShare; A.net = 'nocommit'; await A.note(4, 0, 1); await sleep(1200); await A.settle(); A.net = 'ok'; await A.T('title', '실패 뒤'); await sleep(900); await A.settle(); ok(idx().songs[SONG].sinceShare === s0 + 1, `저장에 실패했다가 다시 저장: 공유 뒤 저장 ${s0} → ${idx().songs[SONG].sinceShare}`);
    // 요약 파일이 깨져도 저장됨 · 곡 설정 파일이 깨지면 까닭을 알려 주고 덮지 않음
    push(f => f.set('_보관함.json', Buffer.from('{ 깨짐'))); await A.T('title', '요약 깨짐'); await sleep(900); await A.settle(); ok(settingOf(jOf(SONG)).songTitle === '요약 깨짐' && idx().songs[SONG], '카드 요약 파일이 깨져도 저장됨 ' + (await A.T('st')).st);
    const good = headFiles().get(SONG + '/scoreworks.json'); push(f => f.set(SONG + '/scoreworks.json', Buffer.from('<<<<<<< 깨짐'))); await A.T('title', '설정 깨짐'); await sleep(900); await A.settle(); const tip = await A.p.getAttribute('#libChip', 'title');
    ok(/scoreworks\.json/.test(tip) && !/인터넷/.test(tip) && /깨짐/.test(headFiles().get(SONG + '/scoreworks.json').toString()), '곡 설정 파일이 깨지면: 인터넷 탓이 아니라 그 까닭을 알림 ' + tip.slice(0, 90)); push(f => f.set(SONG + '/scoreworks.json', good)); await A.T('title', '되살림'); await sleep(900); await A.settle();
    // 저장 공간이 꽉 참 → 보관함에는 저장됨
    await A.p.evaluate(() => { window.__si = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/^hapju-settings:/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return window.__si.call(this, k, v); }; }); await A.T('title', '꽉 참'); await sleep(1500); await A.settle(); ok(settingOf(jOf(SONG)).songTitle === '꽉 참', '이 기기 저장 공간이 꽉 차도 보관함에는 저장됨 ' + settingOf(jOf(SONG)).songTitle); await A.p.evaluate(() => { Storage.prototype.setItem = window.__si; });
    // GitHub에서 폴더 이름을 바꿈 → 새로 고침(다시 열림) 뒤 고치면 새 폴더에
    await A.T('title', '이름 바꾸기 전'); await sleep(900); await A.settle(); await sleep(800); push(f => { for (const [k, v] of [...f]) if (k.startsWith(SONG + '/')) { f.delete(k); f.set('아름다운 나라 (새)/' + k.slice(SONG.length + 1), v); } }, '폴더 이름');
    await A.p.reload(); await A.p.waitForFunction(() => window.__appReady === 'ok'); await A.p.evaluate(() => window.__libT.ms(700)); await A.p.waitForFunction(() => window.__pa.state.score && !window.__pa.loading() && window.__pa.state.bars.length > 20, null, { timeout: 60000 }); await sleep(2500); await A.note(5, 0, 1); await sleep(1200); await A.settle();
    ok(!headFiles().has(SONG + '/scoreworks.json') && Object.keys(jOf('아름다운 나라 (새)').edits[fp].lines[lk]).length > Object.keys(J.edits[fp].lines[lk]).length, '폴더 이름을 바꾼 뒤: 새 폴더에 저장(옛 이름 폴더를 만들지 않음) ' + [...headFiles().keys()].filter(k => /json$/.test(k)).join(' '));
    // 올리지 못한 것이 남은 채 '이 기기에 저장된 악보'에서 지움 → 다시 열면 보관함 것
    A.net = 'off'; await A.note(6, 0, 1); await sleep(1200); await A.p.evaluate(() => { document.getElementById('closeBtn').click(); }); await sleep(300); const nb = Object.keys(jOf('아름다운 나라 (새)').edits[fp].lines[lk]).length;
    await A.p.evaluate(() => { document.getElementById('storeClearAll').click(); }); await sleep(400); A.net = 'ok'; await A.reload(); await A.open('아름다운 나라 (새)'); await sleep(900); await A.settle(); J = jOf('아름다운 나라 (새)'); ln = await A.T('lines');
    ok(Object.keys(J.edits[fp].lines[lk] || {}).length >= nb && ln[lk] && Object.keys(ln[lk]).length >= nb && settingOf(J).songTitle === '이름 바꾸기 전', `이 기기 것을 지우고 다시 열면 보관함 것이 그대로(지운 것으로 덮지 않음) ${nb} → ${Object.keys((J.edits[fp] || {}).lines[lk] || {}).length} · ${settingOf(J).songTitle}`);
  }
  if (GR === '4') {
    const f = '/tmp/pw450-' + process.pid + '.pdf'; fs.writeFileSync(f, sample('1aeefe07'));
    const A = await device('관리자'); await A.page(); const openF = async D => { await D.p.setInputFiles('#pdfInput', f); await D.p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !window.__pa.loading(), null, { timeout: 90000 }); await sleep(1300); };
    await openF(A); const r = await A.note(0, 0, 1), r2 = await A.note(1, 0, 1); await A.note(1, 1, 1); await A.T('title', '공유 제목'); await sleep(900); await A.p.evaluate(() => document.getElementById('ghSave').click()); await sleep(900);
    const pth = Object.keys(pub).find(k => !/index/.test(k)); ok(pth && JSON.parse(pub[pth]).edits.length === 1, '공유 설정 올림 ' + pth);
    // 단원: 처음 열 때 묻는 띠를 고르지 않고 닫음 → 다음에 다시 물음
    const M = await device('단원', false); await M.page(); const offer = () => M.p.evaluate(() => { const o = document.getElementById('ghOffer'); return o.hidden ? '' : document.getElementById('ghOfferText').textContent; });
    await openF(M); ok(/공유 설정/.test(await offer()), '처음: 물음'); await M.p.keyboard.press('Escape'); await sleep(300); ok(!(await offer()), 'Esc로 닫힘'); await M.T('write'); await sleep(900);
    await M.reload(); await openF(M); ok(/공유 설정/.test(await offer()), '고르지 않고 닫으면 다음에 다시 물음 ' + (await offer()).slice(0, 90));
    await M.p.evaluate(() => { window.__pa.state.tempoRows[0].bpm = 77; window.__pa.state.tempoRows[0].edited = true; window.__libT.write(); }); await sleep(900); await M.reload(); await openF(M); const t3 = await offer(); ok(/공유 설정/.test(t3), '그사이 이 기기 설정을 바꿨어도(더 최신이어도) 고를 때까지 물음 ' + t3.slice(0, 110));
    await M.p.click('#ghOfferNo'); await sleep(900); await M.reload(); await openF(M); ok(!(await offer()), '[아니오]를 고르면 다시 묻지 않음 ' + (await offer()).slice(0, 60));
    // 받기에 실패하면(인터넷) 다음에 다시 물음
    const M2 = await device('단원2', false); await M2.page(); await openF(M2); M2.net = 'off'; await M2.p.click('#ghOfferOk'); await sleep(700); M2.net = 'ok'; await M2.T('write'); await sleep(900); await M2.reload(); await openF(M2); const t4 = await M2.p.evaluate(() => { const o = document.getElementById('ghOffer'); return o.hidden ? '' : o.textContent; });
    ok(/공유 설정/.test(t4), '[예]를 눌렀는데 받지 못했으면 다음에 다시 물음'); if (t4) await M2.p.click('#ghOfferOk'); else await M2.p.evaluate(() => document.getElementById('ghLoad').click()); await sleep(1200);
    const cnt = () => M2.p.evaluate(() => window.__chk.count()); ok((await cnt()) === 3 && (await M2.p.evaluate(() => window.__pa.state.title)) === '공유 제목', '[예]: 음 수정 3곳·제목을 받음 ' + (await cnt())); await M2.reload(); await openF(M2); ok(!(await M2.p.evaluate(() => !document.getElementById('ghOffer').hidden)), '받은 뒤에는 묻지 않음');
    // 단원이 제 수정을 하나 하고, 관리자가 음 하나·마디 하나를 되돌려 다시 공유 → 단원 화면에서도 되돌아감(단원 제 수정은 남음)
    const mine = await M2.note(4, 0, 3); await sleep(300); await A.p.evaluate(({ k, a, b }) => { const C = window.__chk; C.setEdit(k, a, 'R', 0, C.raw(k, a)[0], null); C.setEdit(k, b, 'R', 1, C.raw(k, b)[1], null); }, { k: r.k, a: r.bi, b: r2.bi }); await sleep(900); await A.p.evaluate(() => document.getElementById('ghSave').click()); await sleep(1000);
    await M2.reload(); await openF(M2); if (await M2.p.evaluate(() => !document.getElementById('ghOffer').hidden)) await M2.p.click('#ghOfferOk'); else await M2.p.evaluate(() => document.getElementById('ghLoad').click()); await sleep(1200);
    const L = await M2.p.evaluate(() => { const k = Object.keys(localStorage).find(k => k.startsWith('hapju-edits:')); return Object.values(JSON.parse(localStorage.getItem(k)).lines)[0]; });
    ok(!L[r.bi] && L[r2.bi] && Object.keys(L[r2.bi]).length === 1 && L[mine.bi], '관리자가 되돌린 음은 다시 받을 때 단원에게서도 되돌아가고, 단원이 고친 것은 남음 ' + JSON.stringify(Object.fromEntries(Object.entries(L).map(([k, v]) => [k, Object.keys(v)]))));
    // 토큰 있는 기기에서 1MB 넘는 공유 설정(펜 필기 많음): API가 내용을 비워 줌
    const A2 = await device('관리자2'); await A2.page(); A2.big = true; await openF(A2); const t5 = await A2.p.evaluate(() => [document.getElementById('ghState').textContent, !document.getElementById('ghOffer').hidden]); ok(t5[1] && /공유 설정이 있습니다/.test(t5[0]), '1MB 넘는 공유 설정도 토큰 있는 기기에서 받음 ' + t5[0].slice(0, 60)); fs.unlinkSync(f);
  }
  ok(!errs.length, '페이지 오류 0 ' + errs.slice(0, 3).join(' | ')); await b.close(); console.log(`[${GR}] ` + (fails ? 'FAILS ' + fails : 'ALL OK')); process.exit(fails ? 1 : 0);
})().catch(e => { console.log(`FAIL [${GR}] 시험이 멈춤: ` + String(e && e.message).slice(0, 400)); process.exit(1); });
