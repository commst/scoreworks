const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리
// 보관함 시험 공통(pw450·pw456): 가짜 git 저장소 하나 + 공개 저장소(pub)를 기기 여러 대(브라우저 문맥)가 함께 씀. require('./fakelib.cjs')(묶음 이름) → { b, device, jOf, idx, push, edit, … }
const { chromium } = require('playwright'); const fs = require('fs'); const crypto = require('crypto');
module.exports = async GR => {
const APP = process.env.APP || __SWR + '/scoreplay/index.html', _ = 0;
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
const b = await chromium.launch(); const errs = [];
  // 기기 하나: net = 'ok' | 'off'(API 끊김), slowRef = ref 바꾸기 늦춤(ms), slowTree = 목록 늦춤, slowJson = 곡 설정 받기 늦춤, big = 1MB 넘는 파일처럼(contents가 내용을 비움)
  const device = async (name, tok = true) => {
    const D = { name, net: 'ok', slowRef: 0, slowTree: 0, slowJson: 0, big: false, refHits: 0 };
    D.ctx = await b.newContext({ deviceScaleFactor: +process.env.DPR || 1, viewport: { width: 1280, height: 860 } });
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
      if (path === '/git/blobs' && M === 'POST') { const bf = Buffer.from(body.content, body.encoding === 'base64' ? 'base64' : 'utf8'); G.blobs[bsha(bf)] = bf; return J({ sha: bsha(bf) }, 201); }
      if (path.startsWith('/git/blobs/')) { const bf = G.blobs[path.slice(11)]; if (bf && bf.length < 60000 && D.slowJson) await sleep(D.slowJson); return bf ? r.fulfill({ status: 200, headers: CORS, contentType: 'application/octet-stream', body: bf }).catch(() => {}) : NF(); }
      if (path === '/git/ref/heads/dev') return J({ object: { sha: G.head } });
      if (path.startsWith('/git/ref')  && M === 'GET') return NF();
      if (path.startsWith('/git/commits/') && M === 'GET') { const c = G.commits[path.slice(13)]; return c ? J({ sha: path.slice(13), tree: { sha: c.tree } }) : NF(); }
      if (path.startsWith('/contents/') && M === 'GET') { const c = G.commits[u.searchParams.get('ref')] || G.commits[G.head], bf = G.trees[c.tree].get(path.slice(10)); return bf ? J({ sha: bsha(bf), path: path.slice(10), content: '', encoding: 'none' }) : NF(); }
      if (path === '/git/trees' && M === 'POST') { const files = new Map(G.trees[body.base_tree]); for (const e of body.tree) { if (e.content != null) files.set(e.path, Buffer.from(e.content, 'utf8')); else if (e.sha === null) files.delete(e.path); else { const bf = G.blobs[e.sha] || [...files.values()].find(b => bsha(b) === e.sha); if (!bf) return J({ message: 'no blob ' + e.sha }, 422); files.set(e.path, bf); } } return J({ sha: newTree(files) }, 201); }
      if (path === '/git/commits' && M === 'POST') return D.net === 'nocommit' ? J({ message: 'x' }, 500) : J({ sha: newCommit(body.tree, body.parents[0], body.message) }, 201);
      if (path === '/git/refs/heads/dev' && M === 'PATCH') { D.refHits++; if (D.slowRef) await sleep(D.slowRef); if (G.commits[body.sha].parent !== G.head) return J({ message: 'Update is not a fast forward' }, 422); G.head = body.sha; return J({ object: { sha: G.head } }); }
      if (path === '/commits') { const L = []; for (let c = G.head; c && L.length < 8; c = G.commits[c].parent) L.push({ sha: c, commit: { message: G.commits[c].message, author: { name: 'commst', date: G.commits[c].date } } }); return J(L); }
      return NF(); });
    await R(u => u.protocol === 'https:' && !/^(cdn\.jsdelivr\.net|commst\.github\.io|api\.github\.com|raw\.githubusercontent\.com)$/.test(u.hostname), r => r.abort());
    await R(u => u.hostname === 'cdn.jsdelivr.net' && !/pdfjs-dist/.test(u.pathname), r => r.abort());
    await R('https://commst.github.io/scoreworks/**', r => { const f = r.request().url().split('/scoreworks/')[1].split('?')[0].split('#')[0] || 'index.html'; const fp = f === 'index.html' ? APP : __SWR + '/scoreplay/' + f; return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
    D.page = async (wait = true) => { const p = D.p = await D.ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e.message)); D.dlg = []; p.on('dialog', d => { D.dlg.push(d.message()); d.accept().catch(() => {}); });
      await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok'); await p.evaluate(() => window.__libT.ms(700));
      if (tok && wait) await p.waitForFunction(() => window.__lib().cards.length > 0, null, { timeout: 10000 }).catch(() => {}); return p; };
    D.reload = async () => { await D.p.close(); return D.page(); };
    D.T = (fn, ...a) => D.p.evaluate(([f, a]) => window.__libT[f](...a), [fn, a]);
    D.loaded = (f = SONG) => D.p.waitForFunction(f => { const L = window.__lib(); return L.cur && L.cur !== window.__c0 && L.cur.folder === f && L.cur.core0 != null && !window.__pa.loading(); }, f, { timeout: 90000 });
    D.settle = async () => { for (let i = 0; i < 2; i++) { await D.p.waitForFunction(() => { const s = window.__libT.st(); return !s.saving && !s.timer; }, null, { timeout: 15000 }).catch(() => {}); await sleep(150); } };
    D.open = async (f = SONG) => { await D.p.evaluate(f => { [...document.querySelectorAll('#libGrid .lib-card')].find(c => c.querySelector('.lib-t').textContent === f || c.textContent.includes(f)).querySelector('.lib-go').click(); }, f); await D.loaded(f); await sleep(300); await D.settle(); };
    // __c0: 이 뒤에 같은 곡을 다시 열 때 앞에 연 것으로 착각하지 않게
    D.home = async () => { await D.p.evaluate(() => { window.__c0 = window.__lib().cur; document.getElementById('tbLib').click(); }); await sleep(100); await D.p.evaluate(() => { const b = document.querySelector('.lib-crumb .lib-back'); if (b) b.click(); }); await sleep(100); };
    // 진짜 음 수정(앱의 setEdit): 선율 줄 k번째 '음이 둘 넘는 마디'의 ord번째 음을 up만큼
    D.note = (nth, ord, up, name = '고친 것') => D.p.evaluate(([nth, ord, up, name]) => { const S = window.__pa.state, k = String(S.lineIds.map(id => window.__pa.cfgKey(id)).find(k => S.lineCfg[k].role === 'melody')), C = window.__chk; let n = 0;
      for (let bi = 0; bi < S.bars.length; bi++) { const L = C.raw(k, bi); if (L.length < 2 || !L[0].midis || !L[1].midis) continue; if (n++ < nth) continue; C.setEdit(k, bi, 'R', ord, L[ord], { m: [L[ord].midis[0] + up] }); if (name && window.__eds.id() === '~') window.__eds.save(name); return { k, bi, sk: Object.keys(window.__libT.lines() || {}) }; } }, [nth, ord, up, name]);
    D.setCfg = (name, v) => D.p.evaluate(([n, v]) => { const S = window.__pa.state, k = Object.keys(S.lineCfg)[0]; S.lineCfg[k][n] = v; window.__libT.write(); }, [name, v]);
    return D; };
  const done = async () => { ok(!errs.length, '페이지 오류 0 ' + errs.slice(0, 3).join(' | ')); await b.close(); console.log(`[${GR}] ` + (fails ? 'FAILS ' + fails : 'ALL OK')); process.exit(fails ? 1 : 0); };
  // 456번: 편집본 — 이 악보(fp)의 편집본 열쇠('번호/지문')와 기록. named: 원본에서 고친 임시에 이름을 붙임(그래야 보관함에 올라감)
  const edKey = (J, fp) => Object.keys((J || {}).edits || {}).find(k => k.endsWith('/' + fp) && !J.edits[k].gone), edOf = (J, fp) => J.edits[edKey(J, fp)];
  return { b, errs, ok, sleep, sample, bsha, G, newTree, newCommit, headFiles, push, jOf, idx, edit, nCommits, msgs, pub, device, done, edKey, edOf, SONG, OTHER, fs };
};
