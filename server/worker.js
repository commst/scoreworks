// ScoreWorks 중간 서버 (Cloudflare Worker) — 악보 보관함 앞에서 초대 링크를 보고 허락된 악보만 내줌
// 설치: Cloudflare [Workers & Pages]에서 Worker를 만들고 이 파일 전체를 붙여 넣은 뒤,
//       Settings → Variables and Secrets에 비밀 값 GITHUB_TOKEN(보관함 저장소 하나만, Contents 읽기·쓰기)을 넣음. 자세한 것은 server/README.md
// 원칙: 모르는 것은 내주지 않음 — 명단에 없으면 거절, 켜지 않은 곡은 없는 것으로, 악기를 모르는 파일·총보는 파트장에게만.
// export는 default 하나만: 다른 것을 내보내면 Cloudflare가 Worker로 받지 않음(시험은 test/server_test.mjs가 이 글을 읽어 붙여 씀)
const VERSION = 1;
const DEF_REPO = 'commst/scoreworks-library', DEF_ORIGIN = 'https://commst.github.io';
const ROSTER = '_단원.json', EDIT_DIR = '단원 편집';
const KEEP_MS = 30000;            // 목록·명단을 기억하는 시간: 명단에서 막으면 늦어도 30초 뒤부터 막힘
const MAX_EDIT = 400 * 1024;      // 편집본 하나의 크기 한도(무료 요금제의 계산 시간 10ms 안에 들게)

// ---------- 파일 이름 → 악기 ----------
const INSTS = ['해금', '대금', '소금', '피리', '태평소', '가야금', '거문고', '아쟁', '타악', '양금', '생황', '건반', '콘트라베이스', '첼로', '소리'];
const INST_RE = {
  해금: /해금|haegeum/i, 대금: /대금|daegeum/i, 소금: /소금|sogeum/i, 피리: /피리|\bpiri/i, 태평소: /태평소|taepyeongso/i,
  가야금: /가야금|가얏고|(?:25|18|17|12)\s*현|gayageum/i, 거문고: /거문고|geomungo/i, 아쟁: /아쟁|ajaeng/i,
  타악: /타악|장구|장고|[대소]북|모듬|대고|꽹|제금|바라|목탁|심벌|[cs]ymbal|벨|bell|차임|chime|[젬잼]\s*[베배]|djemb|봉고|bongo|[탬템]버린|tambourine|트라이앵글|triangle|카바사|카스바|cabasa|마라카스|[쉐셰]이커|shaker|드럼|drum|스네어|snare|팀파니|timpani|gong|perc|(?:^|[^가-힣])(?:북|징|공|쇠)(?=$|[^가-힣])/i,
  양금: /양금|yanggeum/i, 생황: /생황|saenghwang/i, 건반: /건반|피아노|piano|신디|synth|\bsyn\b|keyboard/i,
  콘트라베이스: /콘트라\s*베이스|contrabass|double\s*bass/i, 첼로: /첼로|cello/i, 소리: /소프라노|알토|테너|바리톤|판소리|민요\s*창|합창|보컬|노래|vocal|soprano|choir|\bsong\b/i,
};
const SCORE_EXT = /\.(pdf|musicxml|mxl|xml)$/i, FULL_RE = /총보|full|score|스코어|스코아/i;
const SKIP_DIR = /^(보관|백업|예전|이전|옛|old\b|backup|archive|단원 편집)/i;
const nfc = s => String(s || '').normalize('NFC');
const tight = s => nfc(s).toLowerCase().replace(/[\s()\[\]{}_\-–·,.]+/g, '');
const stemOf = name => nfc(name).replace(SCORE_EXT, '');

/** 총보면 { full: true }, 아니면 { insts: [...] } — 빈 배열은 '모르는 파일'(파트장에게만) */
function classify(file, folder) {
  const stem = stemOf(file), F = nfc(folder);
  if (FULL_RE.test(stem)) return { full: true, insts: [] };
  if (!tight(stem) || tight(F).includes(tight(stem))) return { full: true, insts: [] };   // 이름이 곡 이름뿐 = 총보로 봄
  let t = stem;
  const names = [F, F.replace(/\(.*?\)/g, ' ').trim(), F.replace(/\s+/g, '')].filter(x => x.length >= 2).sort((a, b) => b.length - a.length);
  for (const n of names) if (t.startsWith(n)) { t = t.slice(n.length); break; }   // '소금 협주곡 길 - 해금'의 앞 '소금'은 곡 이름
  t = t.replace(/[가-힣0-9]+\s*(?:협주곡|산조|독주곡|중주)/g, ' ');
  return { full: false, insts: INSTS.filter(i => INST_RE[i].test(t)) };
}

// ---------- GitHub ----------
class Fail extends Error { constructor(status, code, more) { super(code); this.status = status; this.code = code; this.more = more; } }
const mem = { key: '', at: 0, tree: null, rosterSha: '', roster: null, write: '' };

function gh(env, path, init = {}) {
  return fetch(`https://api.github.com/repos/${env.REPO || DEF_REPO}${path}`, { ...init, headers: {
    Authorization: 'Bearer ' + String(env.GITHUB_TOKEN || '').trim(), 'User-Agent': 'scoreworks-worker', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(init.headers || {}) } });
}
async function ghOk(r) {
  if (r.ok) return r;
  if (r.body) await r.body.cancel();
  throw new Fail(502, r.status === 401 || r.status === 403 || r.status === 404 ? 'token' : 'github');
}
const blob = (env, sha) => gh(env, '/git/blobs/' + sha, { headers: { Accept: 'application/vnd.github.raw+json' } }).then(ghOk);
const encPath = p => p.split('/').map(encodeURIComponent).join('/');

async function load(env, fresh) {
  if (!env.GITHUB_TOKEN) throw new Fail(503, 'no-token');
  const key = (env.REPO || DEF_REPO) + '\n' + env.GITHUB_TOKEN;
  if (!fresh && mem.tree && mem.key === key && Date.now() - mem.at < KEEP_MS) return mem;
  const j = await (await gh(env, '/git/trees/HEAD?recursive=1').then(ghOk)).json();
  if (j.truncated || !Array.isArray(j.tree)) throw new Fail(502, 'github');
  const ro = j.tree.find(t => t.type === 'blob' && nfc(t.path) === ROSTER);
  let roster = { members: [], songs: {} }, rosterSha = ro ? ro.sha : '';
  if (ro && mem.key === key && mem.rosterSha === ro.sha && mem.roster) roster = mem.roster;
  else if (ro) {
    let R = null; try { R = JSON.parse(await (await blob(env, ro.sha)).text()); } catch (e) { if (e instanceof Fail) throw e; }
    if (!R || R.format !== 'scoreworks-members' || !Array.isArray(R.members)) throw new Fail(503, 'roster');   // 명단이 깨졌으면 아무도 들이지 않음
    roster = { members: R.members, songs: R.songs && typeof R.songs === 'object' ? R.songs : {} };
  }
  Object.assign(mem, { key, at: Date.now(), tree: j.tree, roster, rosterSha });
  return mem;
}

// ---------- 누구인지 · 무엇을 볼 수 있는지 ----------
async function sha256(s) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join(''); }
async function who(req, M) {
  const m = /^Bearer\s+([\w-]{20,200})$/.exec(req.headers.get('Authorization') || ''); if (!m) throw new Fail(401, 'invite');
  const h = await sha256(m[1]), u = M.roster.members.find(x => x && x.h === h);
  if (!u || u.off || !u.id || !INSTS.includes(u.inst)) throw new Fail(401, 'invite');
  return { id: String(u.id), name: nfc(u.name), inst: u.inst, leader: u.role === 'leader' };
}
/** 이 사람이 볼 수 있는 곡: [{ folder, files: [{ id, name, size, full, insts }], edits: [{ id, name, inst, size }] }] */
function songsFor(u, M) {
  const by = new Map();
  for (const t of M.tree) {
    if (t.type !== 'blob') continue;
    const seg = t.path.split('/'); if (seg.length < 2) continue;
    const folder = seg[0], F = nfc(folder), set = Object.prototype.hasOwnProperty.call(M.roster.songs, F) ? M.roster.songs[F] : null;
    if (/^[_.]/.test(folder) || !set || set.show !== true) continue;
    let s = by.get(folder); if (!s) by.set(folder, s = { folder, files: [], edits: [] });
    const name = seg[seg.length - 1];
    if (seg.length === 4 && nfc(seg[1]) === EDIT_DIR) {
      const inst = nfc(seg[2]);
      if (/\.json$/i.test(name) && (u.leader || inst === u.inst)) s.edits.push({ id: t.sha, name: nfc(name).replace(/\.json$/i, ''), inst, size: t.size || 0 });
      continue;
    }
    if (!SCORE_EXT.test(name) || /^[_.]/.test(name) || seg.slice(1, -1).some(x => /^[_.]/.test(x) || SKIP_DIR.test(nfc(x)))) continue;
    const ov = set.inst && Object.prototype.hasOwnProperty.call(set.inst, nfc(name)) ? [].concat(set.inst[nfc(name)]) : null;   // 관리자가 고른 악기
    const c = ov ? { full: ov.includes('총보'), insts: ov.includes('총보') ? [] : ov.filter(x => INSTS.includes(x)) } : classify(name, folder);
    if (u.leader || (!c.full && c.insts.includes(u.inst))) s.files.push({ id: t.sha, name: nfc(name), size: t.size || 0, full: c.full, insts: c.insts });
  }
  return [...by.values()].filter(s => s.files.length).map(s => ({ ...s, folder: nfc(s.folder), raw: s.folder })).sort((a, b) => a.folder.localeCompare(b.folder, 'ko'));
}
const strip = s => ({ folder: s.folder, files: s.files, edits: s.edits });

// ---------- 저장 ----------
const cleanName = s => nfc(s).replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().replace(/^\.+|\.+$/g, '').slice(0, 20).trim();
function b64(s) { const u = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < u.length; i += 0x8000) o += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(o); }
async function bodyJson(req) {
  if (Number(req.headers.get('Content-Length') || 0) > MAX_EDIT) throw new Fail(413, 'big');
  const s = await req.text(); if (s.length > MAX_EDIT) throw new Fail(413, 'big');
  let j = null; try { j = JSON.parse(s); } catch (e) {} if (!j || typeof j !== 'object') throw new Fail(400, 'bad'); return j;
}
const editPath = (s, inst, name) => `${s.raw}/${EDIT_DIR}/${inst}/${name}.json`;
async function mine(env, u, s, name) {   // 내가 저장한 것인지 — 저장할 때 서버가 적어 둔 사람 번호로 확인(이름은 겹칠 수 있음)
  const e = s.edits.find(x => x.inst === u.inst && x.name === nfc(name)); if (!e) throw new Fail(404, 'none');
  let J = null; try { J = JSON.parse(await (await blob(env, e.id)).text()); } catch (x) { if (x instanceof Fail) throw x; }
  if (!J || J.by !== u.id) throw new Fail(403, 'not-mine'); return { ...e, J };
}
async function save(env, u, B) {
  const nm = cleanName(B.name); if (!nm) throw new Fail(400, 'name');
  if (!B.data || typeof B.data !== 'object') throw new Fail(400, 'bad');
  for (let n = 0; n < 4; n++) {
    const M = await load(env, n > 0), s = songsFor(u, M).find(x => x.folder === nfc(B.song)); if (!s) { if (!n) continue; throw new Fail(404, 'none'); }   // 처음 못 찾으면 기억해 둔 옛 목록일 수 있어 새로 받아 한 번 더
    let name, old = null, f = s.files.find(x => x.id === B.file);
    if (B.edit) {
      try { old = await mine(env, u, s, B.edit); } catch (e) { if (!n && e instanceof Fail && e.code === 'none') continue; throw e; }
      if (old.id !== B.base) { if (!n) continue; throw new Fail(409, 'changed', { now: old.id }); } name = old.name; f = f || { id: old.J.fileId, name: old.J.file, full: false, insts: [u.inst] }; }   // 원본이 새 악보로 바뀐 뒤에도 예전 악보로 만든 내 편집본은 이어서 저장
    if (!f) { if (!n) continue; throw new Fail(404, 'none'); }
    if (f.full || !f.insts.includes(u.inst)) throw new Fail(403, 'not-my-part');   // 파트장도 저장은 자기 악기만
    if (!old) { const b = `${stemOf(f.name)}_${nm}`, has = x => s.edits.some(e => e.inst === u.inst && e.name.toLowerCase() === x.toLowerCase()); name = b; for (let k = 2; has(name); k++) name = `${b} ${k}`; }
    const rec = JSON.stringify({ format: 'scoreworks-member-edit', v: 1, song: s.folder, file: f.name, fileId: f.id, inst: u.inst, name, by: u.id, who: u.name, at: new Date().toISOString(), data: B.data });
    const r = await gh(env, '/contents/' + encPath(editPath(s, u.inst, name)), { method: 'PUT', body: JSON.stringify({ message: `${u.name}(${u.inst}): ${name} 저장`, content: b64(rec), ...(old ? { sha: old.id } : {}) }) });
    if (r.ok) { const j = await r.json(); mem.at = 0; return { name, id: j.content.sha }; }
    if (r.status !== 409 && r.status !== 422) await ghOk(r);
    if (r.body) await r.body.cancel();   // 그사이 누가 저장함 → 목록을 새로 받아 다시
  }
  throw new Fail(409, 'busy');
}
async function remove(env, u, B) {
  const M = await load(env, true), s = songsFor(u, M).find(x => x.folder === nfc(B.song)); if (!s) throw new Fail(404, 'none');
  const e = await mine(env, u, s, B.edit);
  const r = await gh(env, '/contents/' + encPath(editPath(s, u.inst, e.name)), { method: 'DELETE', body: JSON.stringify({ message: `${u.name}(${u.inst}): ${e.name} 지움`, sha: e.id }) });
  if (r.status === 409 || r.status === 422) { if (r.body) await r.body.cancel(); throw new Fail(409, 'changed'); }
  await ghOk(r); mem.at = 0; return { ok: true };
}

// 연결 확인(관리자 화면): 되는지 안 되는지만 알려 줌 — 악보·명단 내용은 안 나감
async function check(env) {
  const M = await load(env, true);
  if (mem.write !== mem.key) {   // 쓰기 권한: 커밋 없이 늘 같은 작은 덩어리 하나를 만들어 봄(여러 번 해도 하나, 보관함에는 아무것도 안 보임)
    const r = await gh(env, '/git/blobs', { method: 'POST', body: JSON.stringify({ content: 'scoreworks-check', encoding: 'utf-8' }) });
    if (r.body) await r.body.cancel(); if (r.ok) mem.write = mem.key;
  }
  // 명단의 규칙대로 악기마다 단원이 받을 목록을 만들어, 총보나 다른 악기가 섞이지 않는지 봄
  const guard = INSTS.every(inst => songsFor({ id: 'check', inst, leader: false }, M).every(s => s.files.every(f => !f.full && f.insts.includes(inst)) && s.edits.every(e => e.inst === inst)));
  return { app: 'scoreworks', v: VERSION, library: true, write: mem.write === mem.key, guard };
}

// ---------- 길 ----------
async function allowed(env, req, u, M, g) {
  const L = songsFor(u, M); if (L.some(s => (g[1] === 'file' ? s.files : s.edits).some(x => x.id === g[2]))) return true;
  const by = g[1] === 'file' ? new URL(req.url).searchParams.get('edit') : '';   // 원본이 새 악보로 바뀐 뒤: 볼 수 있는 편집본이 가리키는 예전 악보(가리키는 번호는 저장할 때 이 서버가 확인해 적은 것)
  if (!by || !L.some(s => s.edits.some(x => x.id === by))) return false;
  let J = null; try { J = JSON.parse(await (await blob(env, by)).text()); } catch (e) { if (e instanceof Fail) throw e; }
  return !!J && J.fileId === g[2];
}
const me = u => ({ id: u.id, name: u.name, inst: u.inst, leader: u.leader });
async function route(req, env) {
  const p = new URL(req.url).pathname, get = req.method === 'GET';
  if (get && p === '/') return { app: 'scoreworks', v: VERSION };
  if (get && p === '/check') return check(env);
  if (!/^\/(me|songs|file\/[0-9a-f]{40}|edit\/[0-9a-f]{40}|edit)$/.test(p)) throw new Fail(404, 'none');
  const M = await load(env), u = await who(req, M);
  if (get && p === '/me') return me(u);
  if (get && p === '/songs') return { me: me(u), songs: songsFor(u, M).map(strip) };
  const g = /^\/(file|edit)\/(\w+)$/.exec(p);
  if (get && g) {
    if (!await allowed(env, req, u, M, g) && !await allowed(env, req, u, await load(env, true), g)) throw new Fail(404, 'none');   // 방금 저장한 것은 다른 서버 칸의 기억에 없을 수 있어 새로 받아 한 번 더
    return new Response((await blob(env, g[2])).body, { headers: { 'Content-Type': g[1] === 'file' ? 'application/octet-stream' : 'application/json; charset=utf-8' } });
  }
  if (p === '/edit' && req.method === 'PUT') return save(env, u, await bodyJson(req));
  if (p === '/edit' && req.method === 'DELETE') return remove(env, u, await bodyJson(req));
  throw new Fail(405, 'method');
}
export default {
  async fetch(req, env) {
    const allow = String(env.ORIGIN || DEF_ORIGIN).split(',').map(s => s.trim()), o = req.headers.get('Origin');
    const H = { 'Access-Control-Allow-Origin': allow.includes(o) ? o : allow[0], Vary: 'Origin', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...H, 'Access-Control-Allow-Methods': 'GET, PUT, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } });
    let r; try { r = await route(req, env); } catch (e) { const f = e instanceof Fail ? e : new Fail(500, 'error'); r = Response.json({ error: f.code, ...f.more }, { status: f.status }); }
    if (!(r instanceof Response)) r = Response.json(r);
    for (const k in H) r.headers.set(k, H[k]);
    return r;
  },
};
