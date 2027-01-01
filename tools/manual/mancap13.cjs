const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 사용설명서 18장 '악보 보관함' 그림(400번 뒤). 가짜 GitHub 보관함(메모리 git — test/pwlib3.cjs와 같은 꼴)에 곡 폴더 여섯 개를 두고 찍음
// NODE_PATH=/opt/npm-tools/node_modules node tools/manual/mancap13.cjs          모두
// ONLY=66_lib_home,74_lib_list node tools/manual/mancap13.cjs                      일부만
//   글꼴: $SW_ROOT/work/fonts에서 npm i pretendard@1.3.9 @fontsource-variable/outfit
//   샘플: 아름다운나라 총보 1aeefe07 + 파트보 6, 월광 2bc31eef, 홀로아리랑 440699f9, 방황 20983efb, Fly to the sky 40c156c7, 연변목가 52271c34(+ 파트보)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const SM = process.env.SAMPLES || __SWR + '/samples/', S = pre => fs.readFileSync(path.join(SM, fs.readdirSync(SM).find(f => f.startsWith(pre))));
const O = path.resolve(__dirname, 'img') + '/', HTML = 'file://' + path.resolve(process.env.HTML || path.join(__dirname, '../../dist/index.html'));
const FONTS = __SWR + '/work/fonts/node_modules/';
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), want = (...n) => !ONLY.length || n.some(x => ONLY.includes(x));
const CORS = { 'access-control-allow-origin': '*' };
// ---- 가짜 git ----
const bsha = buf => crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf])).digest('hex');
const G = { blobs: {}, trees: {}, commits: {}, head: null, n: 0 };
const newTree = files => { const id = crypto.createHash('sha1').update('t' + (++G.n)).digest('hex'); for (const b of files.values()) G.blobs[bsha(b)] = b; G.trees[id] = files; return id; };
const newCommit = (tree, parent, message, date) => { const id = crypto.createHash('sha1').update('c' + (++G.n)).digest('hex'); G.commits[id] = { tree, parent, message, date: date || new Date().toISOString() }; return id; };
const headFiles = () => G.trees[G.commits[G.head].tree];
const ago = h => new Date(Date.now() - h * 3600e3).toISOString();
const SONG = '아름다운나라';
const otherDevice = (fn, msg) => { const files = new Map(headFiles()), p = SONG + '/scoreworks.json', J = JSON.parse(files.get(p).toString()); fn(J); files.set(p, Buffer.from(JSON.stringify(J))); G.head = newCommit(newTree(files), G.head, msg); };
{ const F = new Map([['README.md', Buffer.from('# 악보 보관함\n')]]);
  const put = (song, full, parts) => { F.set(`${song}/${song}_총보.pdf`, S(full)); for (const [n, pre] of parts) F.set(`${song}/파트보/${n}.pdf`, S(pre)); };
  put('아름다운나라', '1aeefe07', [['대금', '0864d10f'], ['대피리', '3d88b9ec'], ['태평소', '2538b1d8'], ['25현 가야금', '39d7a39f'], ['거문고', '14f8edf6'], ['대아쟁', '3ce2dc15']]);
  put('월광', '2bc31eef', [['대금', '047aeebe'], ['태평소', '31d13b53'], ['해금', '10ef889e'], ['가야금', '2ab6053d'], ['거문고', '2abfe33b'], ['대고공', '03d96428']]);
  put('홀로아리랑', '440699f9', [['거문고', '1a91fe89'], ['소아쟁', '46faff73'], ['타악', '31ca70e4']]);
  put('방황', '20983efb', [['대아쟁', '2096e1c3']]);
  put('Fly to the sky', '40c156c7', [['소아쟁', '0cd0669c'], ['12현 가야금', '17fb45b1'], ['해금', '24e8b370']]);
  put('연변목가', '52271c34', [['장고', 'b36addce'], ['목탁 꽹과리', '952d391a'], ['북', '70437fac']]);
  const I = { format: 'scoreworks-library', v: 1, songs: {
    '월광': { title: '월광', saved: ago(20), by: '연습실 태블릿', sinceShare: 2, shared: ago(70), edits: 14, eds: 2, lines: 18, tempo: 3, memos: 2 },
    '홀로아리랑': { title: '홀로아리랑', saved: ago(50), by: 'PC', sinceShare: 0, shared: ago(49), edits: 6, eds: 1, lines: 12, tempo: 2, memos: 0 },
    '연변목가': { title: '연변목가', saved: ago(120), by: 'PC', sinceShare: 1, shared: '', edits: 0, lines: 9, tempo: 1, memos: 0 } } };
  F.set('_보관함.json', Buffer.from(JSON.stringify(I, null, 1)));
  G.head = newCommit(newTree(F), null, '악보 보관함 시작 · PC', ago(200)); }
const CONCERT = { format: 'hapju-concert', v: 1, saved: ago(30), title: '2027 정기연주회', date: '2027-03-14', note: '', songs: [{ title: '아름다운 나라', file: '', note: '' }, { title: '월광', file: '', note: '' }, { title: '홀로아리랑', file: '', note: '' }] };
async function setup(b, w, h, mobile, noTok) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: !!mobile, hasTouch: !!mobile, colorScheme: 'light', acceptDownloads: true, locale: 'ko-KR' });
  const p = await ctx.newPage(); p.on('dialog', d => d.accept()); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.addInitScript(t => { try { localStorage.setItem('hapju-tips-edit', '1'); if (t) localStorage.setItem('hapju-gh-token', t); } catch (e) {} }, noTok ? '' : 'github_pat_11MANUAL0000_manualmanualmanual7f3K');
  await p.route(/^https:\/\/(?!cdn\.jsdelivr|fonts\.)/, r => r.abort());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: "@font-face{font-family:'Outfit';font-weight:100 900;font-display:swap;src:url(https://fonts.gstatic.com/outfit.woff2) format('woff2')}" }));
  await p.route('https://fonts.gstatic.com/**', r => r.fulfill({ path: FONTS + '@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2', contentType: 'font/woff2' }));
  await p.route('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/**', r => { const fp = FONTS + 'pretendard/dist/web/variable/' + r.request().url().split('/variable/')[1].replace('.min.css', '.css'); return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
  await p.route(u => u.href.startsWith('https://raw.githubusercontent.com/'), r => r.request().url().includes('_concert.json') ? r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(CONCERT) }) : r.fulfill({ status: 404, headers: CORS, body: '' }));
  await p.route(u => u.href.startsWith('https://api.github.com/repos/commst/scoreworks/'), r => { const q = r.request();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT' } });
    if (q.method() === 'PUT') return r.fulfill({ status: 201, headers: CORS, contentType: 'application/json', body: JSON.stringify({ content: { sha: 'x' } }) });
    if (q.url().includes('_concert.json')) return r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ sha: 'cc1', content: Buffer.from(JSON.stringify(CONCERT)).toString('base64') }) });
    return r.fulfill({ status: 404, headers: CORS, contentType: 'application/json', body: '{}' }); });
  await p.route(u => u.href.startsWith('https://api.github.com/repos/commst/scoreworks-library'), r => {
    const q = r.request(), u = new URL(q.url()), pth = decodeURIComponent(u.pathname.slice('/repos/commst/scoreworks-library'.length)), M = q.method();
    if (M === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,POST,PATCH' } });
    const J = (o, st) => r.fulfill({ status: st || 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(o) }), NF = () => J({ message: 'Not Found' }, 404);
    const body = M === 'GET' ? null : JSON.parse(q.postData() || '{}');
    if (pth === '') return J({ default_branch: 'main', private: true, html_url: 'https://github.com/commst/scoreworks-library', permissions: { push: true } });
    if (pth === '/git/trees/main' && M === 'GET') { const t = [], dirs = new Set(); for (const [k, bf] of headFiles()) { t.push({ path: k, type: 'blob', sha: bsha(bf), size: bf.length }); const sg = k.split('/'); for (let i = 1; i < sg.length; i++) dirs.add(sg.slice(0, i).join('/')); } for (const d of dirs) t.push({ path: d, type: 'tree', sha: 'd' }); return J({ sha: G.commits[G.head].tree, tree: t, truncated: false }); }
    if (pth === '/git/blobs' && M === 'POST') { const bf = Buffer.from(body.content, 'base64'); G.blobs[bsha(bf)] = bf; return J({ sha: bsha(bf) }, 201); }
    if (pth.startsWith('/git/blobs/')) { const bf = G.blobs[pth.slice(11)]; return bf ? r.fulfill({ status: 200, headers: CORS, contentType: 'application/octet-stream', body: bf }) : NF(); }
    if (pth === '/git/ref/heads/main') return J({ ref: 'refs/heads/main', object: { sha: G.head, type: 'commit' } });
    if (pth.startsWith('/git/commits/') && M === 'GET') { const c = G.commits[pth.slice(13)]; return c ? J({ sha: pth.slice(13), tree: { sha: c.tree } }) : NF(); }
    if (pth.startsWith('/contents/') && M === 'GET') { const c = G.commits[u.searchParams.get('ref')] || G.commits[G.head], bf = G.trees[c.tree].get(pth.slice(10)); return bf ? J({ sha: bsha(bf), path: pth.slice(10), content: bf.toString('base64'), encoding: 'base64' }) : NF(); }
    if (pth === '/git/trees' && M === 'POST') { const files = new Map(G.trees[body.base_tree]); for (const e of body.tree) { if (e.sha === null) files.delete(e.path); else if (e.sha) files.set(e.path, G.blobs[e.sha]); else files.set(e.path, Buffer.from(e.content, 'utf8')); } return J({ sha: newTree(files) }, 201); }
    if (pth === '/git/commits' && M === 'POST') return J({ sha: newCommit(body.tree, body.parents[0], body.message) }, 201);
    if (pth === '/git/refs/heads/main' && M === 'PATCH') { if (G.commits[body.sha].parent !== G.head) return J({ message: 'not fast forward' }, 422); G.head = body.sha; return J({ object: { sha: G.head } }); }
    if (pth === '/commits') { const L = [], f = u.searchParams.get('path'); for (let c = G.head; c && L.length < 8; c = G.commits[c].parent) { const pa = G.commits[c].parent, a = G.trees[G.commits[c].tree], bb = pa ? G.trees[G.commits[pa].tree] : new Map(); let hit = !f; if (f) for (const k of new Set([...a.keys(), ...bb.keys()])) if (k.startsWith(f + '/') && a.get(k) !== bb.get(k)) hit = true; if (hit) L.push({ sha: c, commit: { message: G.commits[c].message, author: { name: 'commst', date: G.commits[c].date } } }); } return J(L); }
    return NF();
  });
  await p.goto(HTML); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  return p;
}
const shot = (p, n, opt = {}) => want(n) ? p.screenshot({ path: O + n + '.png', ...opt }).then(() => console.log('  찍음', n)) : null;
const el = async (p, sel, n, pad = 6, maxH = 0) => { if (!want(n)) return; const bx = await p.locator(sel).first().boundingBox(); if (!bx) { console.log('  없음', n, sel); return; } await shot(p, n, { clip: { x: Math.max(0, bx.x - pad), y: Math.max(0, bx.y - pad), width: bx.width + pad * 2, height: (maxH ? Math.min(maxH, bx.height) : bx.height) + pad * 2 } }); };
const clip = async (p, n, sels, pad = 8) => { if (!want(n)) return; const bs = []; for (const s of sels) { const b = await p.locator(s).first().boundingBox(); if (b) bs.push(b); } if (!bs.length) return; const x0 = Math.max(0, Math.min(...bs.map(b => b.x)) - pad), y0 = Math.max(0, Math.min(...bs.map(b => b.y)) - pad), x1 = Math.max(...bs.map(b => b.x + b.width)) + pad, y1 = Math.max(...bs.map(b => b.y + b.height)) + pad; await shot(p, n, { clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } }); };
const msgOff = p => p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
const T = (p, fn, ...a) => p.evaluate(([f, a]) => window.__libT[f](...a), [fn, a]);
const settle = p => p.waitForFunction(() => { const s = window.__libT.st(); return !s.saving && !s.timer; }, null, { timeout: 30000 }).catch(() => {});
const nC = () => { let n = 0; for (let c = G.head; c; c = G.commits[c].parent) n++; return n; };
const waitN = async n => { const t0 = Date.now(); while (nC() < n && Date.now() - t0 < 20000) await new Promise(r => setTimeout(r, 200)); };
const pdf = (name, pre) => ({ name, mimeType: 'application/pdf', buffer: S(pre) });

(async () => {
  const b = await chromium.launch();
  // ── PC ──
  const p = await setup(b, 1280, 800);
  await p.waitForFunction(() => window.__lib().cards.length >= 6, null, { timeout: 20000 });
  await p.waitForFunction(() => window.__lib().cc.length >= 3, null, { timeout: 8000 }).catch(() => console.log('  연주회 줄 없음'));
  await p.waitForTimeout(800); await msgOff(p);
  await shot(p, '66_lib_home');
  if (want('74_lib_list')) {   // 403번: 목록으로 보기
    await p.click('#libViewSeg button[data-v="list"]'); await p.waitForTimeout(500); await msgOff(p);
    await shot(p, '74_lib_list');
    await p.click('#libViewSeg button[data-v="card"]'); await p.waitForTimeout(300);
  }
  // 곡 페이지: 대금·거문고를 함께 열 파트보로
  await p.click('#libGrid .lib-card:has-text("아름다운나라") .lib-cv'); await p.waitForSelector('#libSong .lib-act');
  for (const n of ['대금', '거문고']) await p.click(`#libSong .lib-pt button:has-text("${n}")`).catch(() => console.log('  타일 없음', n));
  await p.waitForTimeout(500); await p.evaluate(() => scrollTo(0, 0)); await shot(p, '67_lib_song');
  // 열고 고치기 → 저절로 저장 → 저장 판
  await p.evaluate(() => window.__libT.ms(1500));
  await p.click('#libSong .lib-act .lib-main');
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome') && window.__lib().cur, null, { timeout: 180000 });
  await p.waitForTimeout(3000); await settle(p); await msgOff(p);
  await T(p, 'title', '아름다운 나라'); await waitN(2); await settle(p);
  // 456번: 원본에서 고치기 → [저장] 이름 묻는 칸 → 편집본 · 고르는 판
  const note = nth => p.evaluate(nth => { const S = window.__pa.state, k = String(S.lineIds.map(id => window.__pa.cfgKey(id)).find(k => S.lineCfg[k].role === 'melody')), C = window.__chk; let n = 0; for (let bi = 0; bi < S.bars.length; bi++) { const L = C.raw(k, bi); if (L.length < 2 || !L[0].midis) continue; if (n++ < nth) continue; C.setEdit(k, bi, 'R', 0, L[0], { m: [L[0].midis[0] + 1] }); return; } }, nth);
  for (const k of [0, 2, 5]) await note(k);
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(600); await msgOff(p); await p.mouse.move(700, 500);
  await clip(p, '78_ed_bar', ['#tbSong', '#edPill', '#edSaveBtn'], 8);
  await p.click('#edSaveBtn'); await p.waitForSelector('#edAskName'); await p.waitForTimeout(300); await el(p, '.ed-ask', '79_ed_ask', 10);
  await p.click('#edAskOk'); await waitN(3); await settle(p);
  await p.evaluate(() => window.__eds.pick('')); for (const k of [1, 3, 4, 6, 7]) await note(k); await p.evaluate(() => window.__eds.save('아름다운 나라 (송년 연주회)')); await settle(p);
  await p.evaluate(() => window.__eds.pick(window.__eds.list().find(x => / \(편집\)$/.test(x.name)).id)); await p.waitForTimeout(500); await p.evaluate(() => scrollTo(0, 0)); await msgOff(p);
  await p.click('#edPill'); await p.waitForSelector('#edPop:not([hidden])'); await p.waitForTimeout(300); await clip(p, '80_ed_pop', ['#tbSong', '#edPill', '#edPop'], 10); await p.keyboard.press('Escape');
  await T(p, 'edit', 'zz', '12', { n: 1 }); await p.waitForTimeout(1800); await settle(p);
  await p.evaluate(() => scrollTo(0, 0)); await msgOff(p); await p.waitForTimeout(400);
  await clip(p, '69_lib_chip', ['#tbLib', '#libChip'], 8);
  await p.click('#libChip'); await p.waitForSelector('#libPop:not([hidden])'); await p.waitForTimeout(300); await msgOff(p);
  await clip(p, '70_lib_pop', ['#libChip', '#libPop'], 10);
  await p.keyboard.press('Escape');
  // 두 기기가 같은 마디
  otherDevice(J => { const fp = Object.keys(J.edits).find(k => (J.edits[k].lines || {}).zz); J.edits[fp].lines.zz['12'] = { n: 2 }; J.by = '연습실 태블릿'; }, SONG + ': 음 수정 1마디 · 연습실 태블릿');
  const c = nC(); await T(p, 'edit', 'zz', '12', { n: 3 }); await waitN(c + 1); await settle(p); await msgOff(p);
  await p.click('#libChip'); await p.waitForSelector('#libPop .lib-pop-cf'); await p.waitForTimeout(300); await msgOff(p);
  await clip(p, '71_lib_conf', ['#libChip', '#libPop .lib-pop-h', '#libPop .lib-pop-cf'], 10);
  await p.keyboard.press('Escape');
  // 곡 페이지 저장 기록 · 보관함에 저장된 것
  await p.click('#tbLib'); await p.waitForSelector('#libSong .lib-hl li .lib-hb', { timeout: 15000 }); await p.waitForTimeout(800); await msgOff(p);
  await p.evaluate(() => document.querySelector('#libSong .lib-edb').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
  await el(p, '#libSong .lib-edb', '81_lib_eds', 8);   // 456번: 원본 악보 · 편집본
  await p.evaluate(() => { const v = document.querySelector('#libSong .lib-hl'); v.closest('.lib-box').scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const v = document.querySelector('#libSong .lib-hl').closest('.lib-box'); v.id = 'manHist'; const w = document.querySelector('#libSong .lib-svb'); if (w) w.closest('.lib-box').id = 'manSaved'; });
  await clip(p, '72_lib_hist', ['#manSaved', '#manHist'], 8);
  // 곡 페이지 [총보·파트보 더하기](402번부터 홈의 [새 곡 넣기] 단추는 숨김)
  await p.click('.lib-crumb .lib-back'); await p.click('#libGrid .lib-card:has-text("방황") .lib-cv'); await p.waitForSelector('#libSong .lib-fadd');
  await p.click('#libSong .lib-fadd'); await p.waitForSelector('#libNew:not([hidden])');
  await p.setInputFiles('#libNewPart', [pdf('해금.pdf', '10ef889e'), pdf('대금.pdf', '047aeebe')]);
  await p.evaluate(() => document.getElementById('libNew').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await msgOff(p);
  await el(p, '#libNew', '68_lib_new', 8);
  await p.close();
  if (want('75_lib_token')) {   // 404번: 토큰 없는 기기 — [관리자 · 악보 보관함] → 토큰 입력창
    const q = await setup(b, 1280, 800, false, true);
    await q.click('#lvLibAdminBtn'); await q.waitForSelector('#libTokForm:not([hidden])'); await q.evaluate(() => document.getElementById('libTokIn').blur()); await q.waitForTimeout(300);
    await clip(q, '75_lib_token', ['#lvTabs', '#libTokForm'], 12);
    await q.close();
  }
  await b.close();
})();
