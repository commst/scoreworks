// 중간 서버(server/worker.js) 시험 — 가짜 GitHub으로: 단원은 자기 악기만 열람·저장, 파트장은 관리자와 같음(/gh 길)
//   node test/server_test.mjs            (Node 안에서, 1초)
//   MINIFLARE=<miniflare가 든 node_modules> node test/server_test.mjs   (Cloudflare와 같은 실행기 workerd로)
import fs from 'node:fs'; import crypto from 'node:crypto'; import { createRequire } from 'node:module';
const src = fs.readFileSync(new URL('../server/worker.js', import.meta.url), 'utf8');
const sha = b => crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'), h = s => crypto.createHash('sha256').update(s).digest('hex');
let last = null, F = new Map(), down = 0, calls = 0, token = 'tok', race = null, trunc = false, ro = false;
const gone = [];   // git은 바뀐 파일의 옛 내용도 번호로 꺼낼 수 있음
const put = (p, d) => { if (F.has(p)) gone.push(F.get(p)); F.set(p, Buffer.from(typeof d === 'string' ? d : JSON.stringify(d))); };
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
async function github(req) {
  calls++; const u = new URL(req.url); if (u.host !== 'api.github.com') throw Error('모르는 곳으로 나감: ' + u.host);
  if (down) return J({ message: 'x' }, down); if (req.headers.get('Authorization') !== 'Bearer ' + token || !req.headers.get('User-Agent')) return J({}, 401);
  const p = decodeURIComponent(u.pathname.replace('/repos/commst/scoreworks-library', ''));
  if (p === '/git/trees/HEAD') return J({ truncated: trunc, tree: [...F].map(([path, b]) => ({ type: 'blob', path, sha: sha(b), size: b.length })) });
  if (p === '/git/blobs' && req.method === 'POST') return ro ? J({}, 403) : J({ sha: 'x' }, 201);
  let m = /^\/git\/blobs\/(\w+)$/.exec(p); if (m) { const b = [...F.values(), ...gone].find(x => sha(x) === m[1]); return b ? new Response(b) : J({}, 404); }
  m = /^\/contents\/(.+)$/.exec(p);
  if (m && req.method === 'GET') { last = { p, q: u.search }; return F.has(m[1]) ? J({ sha: sha(F.get(m[1])) }) : J({}, 404); }
  if (m) { if (race) { const f = race; race = null; f(); }
    const B = JSON.parse(await req.text()), old = F.get(m[1]); if (old && !B.sha) return J({}, 422); if (B.sha && (!old || sha(old) !== B.sha)) return J({}, 409);
    if (req.method === 'DELETE') { F.delete(m[1]); return J({}); } const b = Buffer.from(B.content, 'base64'); F.set(m[1], b); return J({ content: { sha: sha(b) } }, old ? 200 : 201); }
  if (/^\/git\/trees\/dev$/.test(p) || p === '/git/trees' || p === '/git/commits' || /^\/git\/refs?\/heads\/dev$/.test(p) || p === '' || p === '/commits' || p.startsWith('/repos/commst/scoreworks/')) { const body = req.method === 'GET' ? '' : await req.text(); last = { p, m: req.method, q: u.search, body, accept: req.headers.get('Accept') }; if (p.startsWith('/repos/') && req.method === 'PUT') return J({ message: 'Resource not accessible by personal access token' }, 403); return J({ did: p }); }
  return J({}, 404);
}
const C = { min: 'minji-code-000000000001', seo: 'seoyeon-code-0000000002', ji: 'jiwoo-code-000000000003', ha: 'hajun-code-000000000004', off: 'gone-code-0000000000005' };
const roster = { format: 'scoreworks-members', v: 1, members: [
  { id: 'm1', name: '민지', inst: '해금', role: 'member', h: h(C.min) }, { id: 'm2', name: '서연', inst: '해금', role: 'member', h: h(C.seo) },
  { id: 'm3', name: '지우', inst: '해금', role: 'leader', h: h(C.ji) }, { id: 'm4', name: '하준', inst: '대금', role: 'member', h: h(C.ha) }, { id: 'm5', name: '그만둠', inst: '해금', role: 'leader', h: h(C.off), off: true } ],
  songs: { 월광: { show: true, inst: { '월광 - 가I.pdf': '가야금' } }, '소금 협주곡 길': { show: true }, 방황: { show: false } } };
const reset = () => { F = new Map(); for (const p of ['월광/월광 - Full Score.pdf', '월광/월광 - 해금.pdf', '월광/월광 - 대금.pdf', '월광/월광 - 가I.pdf', '월광/월광 - 이상한것.pdf', '월광/월광.pdf', '월광/보관(원본)/월광-해금.pdf', '월광/scoreworks.json',
  '소금 협주곡 길/소금 협주곡 길 -  해금.pdf', '소금 협주곡 길/소금 협주곡 길 -  소금.pdf', '소금 협주곡 길/소금 협주곡 길 - 총보.pdf', '방황/방황 - 해금.pdf', '켜지않음/켜지않음 - 해금.pdf', 'README.md']) put(p, 'PDF ' + p); put('_단원.json', roster); };
reset();
let call, fresh;
if (process.env.MINIFLARE) {
  const { Miniflare, Response: R } = createRequire(process.env.MINIFLARE + '/x.js')('miniflare'); let mf;
  const conv = async q => { const r = await github(q); return new R(Buffer.from(await r.arrayBuffer()), { status: r.status }); };
  const boot = () => new Miniflare({ modules: true, script: src, compatibilityDate: '2026-01-01', bindings: { GITHUB_TOKEN: 'tok' }, outboundService: conv });
  mf = boot(); fresh = async () => { await mf.dispose(); mf = boot(); }; call = (p, o) => mf.dispatchFetch('https://w.dev' + p, o); process.on('exit', () => mf.dispose());
} else {
  const real = globalThis.fetch; globalThis.fetch = (u, o) => github(new Request(u, o)); void real; let W, n = 0;
  fresh = async () => { W = (await import('data:text/javascript;base64,' + Buffer.from(src + `\n// ${n++}`).toString('base64'))).default; }; await fresh();
  call = (p, o) => W.fetch(new Request('https://w.dev' + p, o), { GITHUB_TOKEN: 'tok' });
}
let ok = 0, bad = 0; const T = (n, c, x) => { c ? ok++ : (bad++, console.log('✗', n, x === undefined ? '' : JSON.stringify(x))); };
const as = async (c, p, m, b) => { const r = await call(p, { method: m || 'GET', headers: { Origin: 'https://commst.github.io', ...(c ? { Authorization: 'Bearer ' + c } : {}) }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { s: r.status, t, j, r }; };
const names = async c => (await as(c, '/songs')).j.songs.flatMap(s => s.files.map(f => f.name)), idOf = p => sha(F.get(p));
const full = '월광/월광 - Full Score.pdf', hae = '월광/월광 - 해금.pdf', dae = '월광/월광 - 대금.pdf';
// 들어오기
for (const c of [null, 'x', 'nobody-code-0000000000', C.off]) for (const p of ['/me', '/songs', '/file/' + idOf(hae)]) T('초대 없이 거절 ' + c + p, (await as(c, p)).s === 401);
T('나', (await as(C.min, '/me')).j.inst === '해금'); T('첫 길은 내용 없음', Object.keys((await as(null, '/')).j).join() === 'app,v'); ro = true; { const c = (await as(null, '/check')).j; T('연결 확인: 읽기만 되는 토큰', c.library === true && c.write === false && c.guard === true, c); } ro = false; { const c = (await as(null, '/check')).j; T('연결 확인: 쓰기까지', c.write === true && Object.keys(c).sort().join() === 'app,guard,library,v,write', c); }
// 열람
T('해금 단원 목록', (await names(C.min)).sort().join('|') === ['소금 협주곡 길 -  해금.pdf', '월광 - 해금.pdf'].sort().join('|'), await names(C.min));
T('대금 단원 목록', (await names(C.ha)).join() === '월광 - 대금.pdf', await names(C.ha));
const lf = await names(C.ji); T('파트장은 모두(숨긴 곡도)', lf.length === 11 && lf.includes('월광 - Full Score.pdf') && lf.includes('월광 - 이상한것.pdf') && lf.some(x => /방황/.test(x)) && lf.some(x => /켜지/.test(x)), lf);
T('자기 것 열기', (await as(C.min, '/file/' + idOf(hae))).t === 'PDF ' + hae);
for (const p of [full, dae, '월광/월광.pdf', '월광/월광 - 이상한것.pdf', '월광/보관(원본)/월광-해금.pdf', '월광/scoreworks.json', '_단원.json', 'README.md', '방황/방황 - 해금.pdf', '소금 협주곡 길/소금 협주곡 길 -  소금.pdf']) { const r = await as(C.min, '/file/' + idOf(p)), e = await as(C.min, '/edit/' + idOf(p)); T('단원이 못 여는 것 ' + p, r.s === 404 && e.s === 404 && !/PDF/.test(r.t + e.t)); }
T('파트장은 총보 열기', (await as(C.ji, '/file/' + idOf(full))).s === 200); T('파트장도 명단은 못 봄', (await as(C.ji, '/file/' + idOf('_단원.json'))).s === 404); T('파트장은 숨긴 곡도 봄', (await as(C.ji, '/file/' + idOf('방황/방황 - 해금.pdf'))).s === 200);
// 저장
const body = (o = {}) => ({ song: '월광', file: idOf(hae), name: '민지', data: { lines: { a: 1 } }, ...o }), before = F.size;
let r = await as(C.min, '/edit', 'PUT', body()); const E1 = r.j, P1 = '월광/단원 편집/해금/월광 - 해금_민지.json';
T('파일명_이름으로 저장', r.s === 200 && E1.name === '월광 - 해금_민지' && F.has(P1), r.j); T('원본 그대로', F.get(hae).toString() === 'PDF ' + hae && F.size === before + 1);
T('한글 내용 그대로', JSON.parse(F.get(P1)).who === '민지' && JSON.parse(F.get(P1)).by === 'm1');
T('이어서 저장', (r = await as(C.min, '/edit', 'PUT', body({ edit: E1.name, base: E1.id, data: { n: 2 } }))).s === 200 && JSON.parse(F.get(P1)).data.n === 2, r.j); const E2 = r.j;
T('그사이 바뀐 것 위에 덮지 않음', (await as(C.min, '/edit', 'PUT', body({ edit: E1.name, base: E1.id }))).s === 409);
T('남이 같은 이름이면 번호', (r = await as(C.seo, '/edit', 'PUT', body())).j.name === '월광 - 해금_민지 2', r.j);
T('남의 것 위에 저장 못 함', (await as(C.seo, '/edit', 'PUT', body({ edit: E1.name, base: E2.id }))).s === 403); T('남의 것 못 지움', (await as(C.seo, '/edit', 'DELETE', { song: '월광', edit: E1.name })).s === 403);
T('같은 악기끼리 봄', (await as(C.seo, '/edit/' + E2.id)).j.data.n === 2); T('다른 악기는 못 봄', (await as(C.ha, '/edit/' + E2.id)).s === 404 && !(await as(C.ha, '/songs')).j.songs.some(s => s.edits.length)); T('파트장은 봄', (await as(C.ji, '/edit/' + E2.id)).s === 200);
T('단원이 다른 악기에 저장 못 함', (await as(C.min, '/edit', 'PUT', body({ file: idOf(dae) }))).s === 404); T('파트장도 총보·다른 악기에 저장 못 함', (await as(C.ji, '/edit', 'PUT', body({ file: idOf(dae) }))).s === 403 && (await as(C.ji, '/edit', 'PUT', body({ file: idOf(full) }))).s === 403);
T('파트장 자기 악기 저장', (await as(C.ji, '/edit', 'PUT', body({ name: '지우' }))).j.name === '월광 - 해금_지우');
r = await as(C.min, '/edit', 'PUT', body({ name: '../../../대금/x' })); T('이름으로 다른 폴더에 못 감', r.s === 200 && ![...F.keys()].some(k => /\.\.\//.test(k)) && F.has(`월광/단원 편집/해금/${r.j.name}.json`), r.j);
for (const n of ['', ' ', '///', '...', null]) T('빈 이름 거절 ' + n, (await as(C.min, '/edit', 'PUT', body({ name: n }))).s === 400);
T('너무 큰 것 거절', (await as(C.min, '/edit', 'PUT', body({ data: { a: 'x'.repeat(500000) } }))).s === 413); T('숨긴 곡에 저장 못 함', (await as(C.min, '/edit', 'PUT', body({ song: '방황', file: idOf('방황/방황 - 해금.pdf') }))).s === 404);
race = () => put('월광/단원 편집/해금/월광 - 해금_동시.json', { by: 'm2' }); T('동시에 같은 이름', (r = await as(C.min, '/edit', 'PUT', body({ name: '동시' }))).j.name === '월광 - 해금_동시 2', r.j);
const oldId = idOf(hae); put(hae, 'PDF 새 악보'); await fresh(); T('원본이 바뀐 뒤에도 내 편집본 이어서', (r = await as(C.min, '/edit', 'PUT', body({ file: oldId, edit: E1.name, base: E2.id, data: { n: 3 } }))).s === 200 && JSON.parse(F.get(P1)).fileId === oldId, r.j);
{ const e = (await as(C.min, '/songs')).j.songs.find(s => s.folder === '월광').edits.find(x => x.name === E1.name); T('예전 악보는 그냥은 안 되고', (await as(C.min, '/file/' + oldId)).s === 404); T('내 편집본이 가리키면 예전 악보도', (await as(C.min, `/file/${oldId}?edit=${e.id}`)).t === 'PDF ' + hae);
  T('편집본을 대도 총보·다른 악기는 안 됨', (await as(C.min, `/file/${idOf(full)}?edit=${e.id}`)).s === 404 && (await as(C.min, `/file/${idOf(dae)}?edit=${e.id}`)).s === 404); T('다른 악기 단원은 그 편집본으로도 안 됨', (await as(C.ha, `/file/${oldId}?edit=${e.id}`)).s === 404); }
T('지우기', (await as(C.min, '/edit', 'DELETE', { song: '월광', edit: E1.name })).s === 200 && !F.has(P1));
// 461번: 특정 곡의 총보·다른 악기를 사람마다 허용
reset(); await fresh(); const g = (c, o) => as(c, '/grant', 'PUT', { id: 'm1', song: '월광', what: '총보', edit: true, ...o }), mem1 = id => JSON.parse(F.get('_단원.json')).members.find(m => m.id === id), W = async c => (await as(c, '/songs')).j.songs.find(s => s.folder === '월광');
T('단원은 명단·허용 못 함', (await as(C.min, '/people')).s === 403 && (await g(C.min, { id: 'm2' })).s === 403 && (await g(C.min)).s === 403 && !mem1('m1').more); r = await as(C.ji, '/people'); T('파트장 명단: 단원만, 초대 표는 안 나감', r.j.people.map(p => p.id).join() === 'm1,m2,m4' && !/"h"|[0-9a-f]{64}/.test(r.t), r.j);
T('허용 전에는 총보 안 열림', (await as(C.min, '/file/' + idOf(full))).s === 404); r = await g(C.ji, { edit: false }); T('열람만 허용', r.s === 200 && mem1('m1').more.length === 1 && mem1('m1').more[0].by === '지우(해금 파트장)' && mem1('m1').h === h(C.min), r.j); await fresh();
T('이제 총보 열림', (await as(C.min, '/file/' + idOf(full))).s === 200 && (await W(C.min)).files.find(f => f.full).save === ''); T('다른 곡 총보·다른 악기는 그대로 안 됨', (await as(C.min, '/file/' + idOf('소금 협주곡 길/소금 협주곡 길 - 총보.pdf'))).s === 404 && (await as(C.min, '/file/' + idOf(dae))).s === 404); T('다른 단원은 안 됨', (await as(C.seo, '/file/' + idOf(full))).s === 404);
T('열람만이면 저장 안 됨', (await as(C.min, '/edit', 'PUT', body({ file: idOf(full) }))).s === 403); await g(C.ji); T('같은 것은 바꿔 적음', mem1('m1').more.length === 1 && mem1('m1').more[0].edit === true); await g(C.ji, { what: '대금' }); await fresh();
r = await as(C.min, '/edit', 'PUT', body({ file: idOf(full) })); const PF = '월광/단원 편집/총보/월광 - Full Score_민지.json'; T('허용받은 총보 저장', r.j.name === '월광 - Full Score_민지' && F.has(PF) && JSON.parse(F.get(PF)).inst === '총보', r.j);
let q = await as(C.min, '/edit', 'PUT', body({ file: idOf(full), edit: r.j.name, base: r.j.id, inst: '총보', data: { n: 9 } })); T('이어서 저장', q.s === 200 && JSON.parse(F.get(PF)).data.n === 9, q.j); T('자리를 속이면 안 됨', (await as(C.min, '/edit', 'PUT', body({ file: idOf(full), edit: r.j.name, base: q.j.id, inst: '소금' }))).s === 403 && (await as(C.min, '/edit', 'PUT', body({ file: idOf(hae), edit: r.j.name, base: q.j.id, inst: '총보' }))).s === 403);
T('허용받은 악기 저장', (r = await as(C.min, '/edit', 'PUT', body({ file: idOf(dae) }))).j.name === '월광 - 대금_민지' && F.has('월광/단원 편집/대금/월광 - 대금_민지.json'), r.j); T('그 악기 단원도 봄', (await W(C.ha)).edits.length === 1 && (await W(C.ha)).edits[0].inst === '대금'); T('총보 편집본은 허용 안 된 단원에게 안 보임', !(await W(C.seo)).edits.length && (await as(C.seo, '/edit/' + q.j.id)).s === 404); T('자기 악기 저장은 그대로', (r = await as(C.min, '/edit', 'PUT', body())).j.name === '월광 - 해금_민지', r.j);
T('잘못된 허용 거절', (await g(C.ji, { what: '피아노' })).s === 400 && (await g(C.ji, { edit: 1 })).s === 400 && (await g(C.ji, { song: '방황' })).s === 404 && (await g(C.ji, { id: 'm3' })).s === 404 && (await g(C.ji, { id: 'm5' })).s === 404 && (await g(C.ji, { id: 'zz' })).s === 404);
race = () => { const R = JSON.parse(F.get('_단원.json')); R.members[3].name = '하준이'; put('_단원.json', R); }; await g(C.ji, { id: 'm2' }); T('그사이 명단이 바뀌면 그 위에', mem1('m4').name === '하준이' && mem1('m2').more.length === 1); { const R = JSON.parse(F.get('_단원.json')); R.songs.월광.show = false; put('_단원.json', R); await fresh(); T('숨긴 곡은 허용했어도 안 보임', (await as(C.min, '/file/' + idOf(full))).s === 404 && (await g(C.ji, { id: 'm2', edit: null })).s === 200 && !mem1('m2').more); R.members[1].more = undefined; R.songs.월광.show = true; put('_단원.json', R); await fresh(); }
await g(C.ji, { edit: null }); await fresh(); T('거두면 못 열고 못 저장', (await as(C.min, '/file/' + idOf(full))).s === 404 && (await as(C.min, '/edit/' + q.j.id)).s === 404 && (await as(C.min, '/edit', 'PUT', body({ file: idOf(full), edit: '월광 - Full Score_민지', base: q.j.id, inst: '총보' }))).s === 403 && F.has(PF));
{ const R = JSON.parse(F.get('_단원.json')); R.members[2].more = [{ song: '월광', what: '총보', edit: true }]; R.members[3].more = [null, 5, { song: '월광', what: '_단원' }, { song: 3, what: '총보' }]; put('_단원.json', R); await fresh(); T('파트장에게 총보 편집 허용', (await as(C.ji, '/edit', 'PUT', body({ file: idOf(full), name: '지우' }))).j.name === '월광 - Full Score_지우'); T('이상한 허용은 없는 것으로', (await names(C.ha)).join() === '월광 - 대금.pdf'); T('연결 확인 규칙 그대로', (await as(null, '/check')).j.guard === true); } reset();
// 469번: 파트장은 서버 설정 말고는 관리자와 같음 — 앱이 GitHub에 묻는 것을 대신 물어 줌
{ const L = '/gh/repos/commst/scoreworks-library', P = '/gh/repos/commst/scoreworks', s40 = 'a'.repeat(40), ro1 = idOf('_단원.json');
  for (const c of [null, C.min, C.off]) for (const p of [L, L + '/git/trees/dev?recursive=1', L + '/git/blobs/' + ro1, P + '/contents/settings/a.json']) { r = await as(c, p); T('파트장만 ' + c + p, r.s === (c === C.min ? 403 : 401) && !/members/.test(r.t), r.t); }
  T('단원은 명단도 못 고침', (await as(C.min, L + '/git/refs/heads/dev', 'PATCH', { sha: s40 })).s === 403);
  T('파트장: 저장소·나무', (await as(C.ji, L)).j.did === '' && (await as(C.ji, L + '/git/trees/dev?recursive=1')).s === 200 && last.q === '?recursive=1'); r = await as(C.ji, L + '/git/blobs/' + ro1); T('파트장: 명단 읽기', r.s === 200 && r.j.format === 'scoreworks-members'); T('파트장: 숨긴 곡 파일', (await as(C.ji, L + '/git/blobs/' + idOf('방황/방황 - 해금.pdf'))).t === 'PDF 방황/방황 - 해금.pdf');
  T('한글 길', (await as(C.ji, L + '/contents/' + encodeURIComponent('월광') + '/scoreworks.json?ref=dev')).j.sha === idOf('월광/scoreworks.json'));
  r = await as(C.ji, L + '/git/commits', 'POST', { message: '월광: 음 1마디', tree: s40, parents: [s40] }); T('누가 했는지 기록에', r.s === 200 && JSON.parse(last.body).message === '월광: 음 1마디 · 지우(해금 파트장)' && JSON.parse(last.body).tree === s40, last.body); await as(C.ji, L + '/git/commits', 'POST', { message: 'x · 지우(해금 파트장)' }); T('두 번 적지 않음', JSON.parse(last.body).message === 'x · 지우(해금 파트장)');
  r = await as(C.ji, L + '/git/refs/heads/dev', 'PATCH', { sha: s40, force: true }); T('강제로 덮지 못함', r.s === 200 && last.m === 'PATCH' && JSON.parse(last.body).force === false, last.body); T('번호가 아니면 거절', (await as(C.ji, L + '/git/refs/heads/dev', 'PATCH', { sha: 'x' })).s === 400);
  for (const [p, m] of [[L + '/git/refs/heads/dev', 'DELETE'], [L + '/contents/a.pdf', 'PUT'], [L + '/contents/a.pdf', 'DELETE'], [L + '/collaborators'], [L + '/actions/secrets'], [L + '/contents/a%2F..%2F..%2Fkeys'], ['/gh/repos/commst/other'], ['/gh/repos/commst/scoreworks-library2/git/blobs/' + s40], [P + '/contents/index.html'], [P + '/contents/index.html', 'PUT'], [P + '/git/trees', 'POST'], [P + '/git/refs/heads/main', 'PATCH'], ['/gh/user']]) { last = null; r = await as(C.ji, p, m, m ? {} : undefined); T('막힌 길 ' + (m || 'GET') + p, r.s === 404 && !last, r.t); }
  T('공유 설정 읽기', (await as(C.ji, P + '/contents/settings/index.json?ref=main')).s === 200); r = await as(C.ji, P + '/contents/settings/a.json', 'PUT', { message: '설정', content: '' }); T('공개 저장소 권한이 없으면 GitHub 답 그대로', r.s === 403 && /not accessible/.test(r.j.message), r.j);
  down = 401; r = await as(C.ji, L); T('서버 토큰 탈은 초대 끝남과 다름', r.s === 502 && r.j.error === 'token', r.j); down = 0;
  { const R = JSON.parse(F.get('_단원.json')); R.members[2].off = true; put('_단원.json', R); } T('막힌 파트장은 30초 안에도 못 바꿈', (await as(C.ji, L + '/git/refs/heads/dev', 'PATCH', { sha: s40 })).s === 401); reset(); await fresh(); }
// 기억·명단 바뀜·탈
calls = 0; await as(C.min, '/songs'); const c1 = calls; await as(C.min, '/songs'); T('목록은 잠깐 기억', calls === c1, [c1, calls]);
const R2 = JSON.parse(JSON.stringify(roster)); R2.members[0].off = true; R2.members[1].role = 'leader'; put('_단원.json', R2); await fresh(); T('막으면 못 들어옴', (await as(C.min, '/songs')).s === 401); T('역할을 바꾸면 같은 링크로 총보', (await as(C.seo, '/file/' + idOf(full))).s === 200);
put('_단원.json', '{깨짐'); await fresh(); T('명단이 깨지면 아무도 못 들어옴', (r = await as(C.ji, '/songs')).s === 503 && r.j.error === 'roster', r.j); F.delete('_단원.json'); await fresh(); T('명단이 없으면 거절', (await as(C.ji, '/songs')).s === 401);
reset(); down = 401; await fresh(); T('토큰 탈', (r = await as(C.min, '/songs')).s === 502 && r.j.error === 'token' && (await as(null, '/check')).s === 502, r.j); down = 500; T('GitHub 탈', (await as(C.min, '/songs')).j.error === 'github'); down = 0; trunc = true; await fresh(); T('잘린 목록은 안 씀', (await as(C.min, '/songs')).s === 502); trunc = false;
// 471번: 이름 맨 뒤의 악기 먼저('_'·'-' 모두)
{ const cl = new Function(src.slice(src.indexOf('const INSTS'), src.indexOf('// ---------- GitHub')) + ';return classify')(), w = (d, f) => { const c = cl(f, d); return c.full ? '총보' : c.insts.join('+'); };
  for (const [d, f, x] of [['길', '소금을 위한 길_해금.pdf', '해금'], ['길', '소금을 위한 길 - 해금.pdf', '해금'], ['길', '소금을 위한 길-해금2.pdf', '해금'], ['소금협주곡 길', '소금협주곡 길_해금.pdf', '해금'], ['길', '소금을 위한 길_대아쟁.pdf', '아쟁'], ['길', '소금을 위한 길_총보.pdf', '총보'], ['방황', '방황 - 피리-태평소.pdf', '피리+태평소'], ['방황', '방황_대피리_태평소.pdf', '피리+태평소'], ['방황', '방황 - 피리1&태평소(생황)_2부.pdf', '피리+태평소+생황'], ['방황', '방황 - 해금 1_5부.pdf', '해금'], ['방황', '방황 해금.mxl', '해금'], ['방황', '방황_모름.pdf', ''], ['방황', '방황.pdf', '총보'], ['다른', '해금과 대금_장구.pdf', '타악'], ['방황', '방황 - 총보-(F)_V5-가야금.pdf', '총보']]) T(`이름 ${f}`, w(d, f) === x, w(d, f)); }
// 브라우저
r = await call('/songs', { method: 'OPTIONS', headers: { Origin: 'https://commst.github.io' } }); T('미리 묻기', r.status === 204 && r.headers.get('access-control-allow-origin') === 'https://commst.github.io'); r = await call('/', { headers: { Origin: 'https://evil.example' } }); T('다른 사이트 허락 안 함', r.headers.get('access-control-allow-origin') === 'https://commst.github.io'); await r.text();
T('없는 길', (await as(C.min, '/repos')).s === 404 && (await as(C.min, '/songs', 'POST')).s === 405);
console.log(`${ok}개 통과${bad ? `, ${bad}개 실패` : ''}`); process.exit(bad ? 1 : 0);
