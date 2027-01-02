// ---------- 460번: 단원별 파트보 공유 ----------
// 보관함(비공개 저장소) 앞에 중간 서버(server/worker.js, Cloudflare Worker)를 두고, 단원·파트장은 사람마다 받은 초대 링크로 자기 악기 파트보만(파트장은 모두) 열고
// 고친 것을 '<파일 이름>_<이름>'으로 저장함(파트장은 469번부터 관리자 화면 그대로 — psLead). 원본은 늘 그대로. 관리자는 지금처럼 자기 토큰으로 GitHub에 바로 닿고, 이 파일의 아래쪽 '관리자' 화면에서 명단·보여 줄 곡을 정함.
//   링크 = https://…/scoreworks/#join=<초대 코드>.<서버 주소>   (#뒤는 어디에도 보내지지 않음)
//   단원 편집본 = <곡>/단원 편집/<악기>/<이름>.json  { format:'scoreworks-member-edit', file, fileId, inst, name, by, who, at, data:{ fp, title, lines, memos, memosAt, inks } }
//   명단 = 보관함 맨 위 _단원.json { format:'scoreworks-members', server, members:[{id,name,inst,role,h,off}], songs:{ 곡: { show, inst:{ 파일: 악기 } } } }  (h = 초대 코드의 sha256 — 코드 자체는 관리자 기기에만)
//   이 기기의 기록: hapju-ps-me(초대받은 사람) · -list(지난 목록) · -links(내 편집본 ↔ 서버 편집본) · -keys(악보 열쇠 → 곡·파일) · -seen(본 악보), IndexedDB 'me:<sha>'(편집본 내용)
//   편집본 번호 'm-…' = 다른 사람 편집본(보기만 — 고치면 그 모습에서 새 임시 편집이 시작됨)
// 전역은 모두 var·function(113번)
var PS_CLS = (() => {
/*__CLASSIFY__*/
  return { INSTS, classify, nfc, stemOf, cleanName };
})();
var PS_ROSTER = '_단원.json', PS_DIR = '단원 편집', PS_SAVE_MS = 4000, PS_WAIT_MS = 30000, PS_SERVER_V = 4;
var PS = { me: null, list: [], at: 0, busy: null, err: '', gone: false, off: false, dels: [], page: 'home', song: null, join: null, cur: null, recs: new Map(), t: 0, st: '', stAt: 0, stMsg: '', flushing: null, applying: false, opening: false, q: '',
  ap: '', ros: null, rosBusy: false, rosMsg: '', rosQ: [], rosT: 0, link: null, form: null, chk: null, openFiles: '' };
function psLs(k, v) { try { if (v === undefined) return localStorage.getItem('hapju-ps-' + k) || ''; if (v === null) localStorage.removeItem('hapju-ps-' + k); else localStorage.setItem('hapju-ps-' + k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch (e) { return v === undefined ? '' : false; } }
function psLsJ(k) { try { return JSON.parse(psLs(k) || 'null'); } catch (e) { return null; } }
PS.me = (o => o && o.srv && o.code && o.inst ? o : null)(psLsJ('me'));
function psOn() { return !!PS.me && !libOn(); }
// 469번: 파트장은 서버 설정 말고는 관리자와 같음 — 서버 코드 3판부터 관리자 화면(보관함)을 그대로 쓰고, libApi가 GitHub 대신 서버의 /gh 길로 물음. 예전 서버면 앞의 파트장 화면(psOn)
function psLead() { return !!(PS.me && PS.me.leader && PS.me.sv >= 3 && !PS.gone) && !ghOwn(); }
function psUi() { return !!PS.join || psOn(); }
function psBtn(cls, ic, text, fn) { const b = tipNode('button', cls); b.type = 'button'; if (ic) b.innerHTML = IC(ic); if (text) b.append((ic ? ' ' : '') + text); if (fn) b.addEventListener('click', fn); return b; }
function psIco(ic, cls) { const s = tipNode('span', 'lib-ei' + (cls ? ' ' + cls : '')); s.innerHTML = IC(ic); return s; }
function psChipEl(ic, text, cls) { const c = tipNode('span', 'lib-chip' + (cls ? ' ' + cls : '')); if (ic) c.innerHTML = IC(ic); c.append((ic ? ' ' : '') + text); return c; }
function psBoxName(me) { me = me || PS.me; return me && !me.leader ? me.inst + ' 악보함' : '악보함'; }
function psWho(me) { return me.name + ' · ' + me.inst + (me.leader ? ' 파트장' : ''); }

// ---------- 서버 ----------
var PS_ERR = { invite: '이 초대 링크로는 더 열 수 없어요. 관리자에게 새 링크를 받아 주세요.', none: '악보함에서 찾지 못했어요. 관리자가 곡을 숨겼거나 파일이 바뀌었을 수 있어요.', 'not-mine': '다른 사람이 저장한 것은 바꿀 수 없어요.', 'not-my-part': '이 악보에 저장하는 것은 허용되어 있지 않아요.', 'not-leader': '파트장만 할 수 있어요.', big: '편집본이 너무 커서 저장하지 못했어요. 펜 필기를 줄여 주세요.', name: '이름을 적어 주세요.',
  token: '서버가 보관함을 열지 못하고 있어요. 관리자에게 알려 주세요(서버의 토큰 확인).', 'no-token': '서버에 아직 토큰이 들어 있지 않아요. 관리자에게 알려 주세요.', roster: '단원 명단 파일을 읽지 못했어요. 관리자에게 알려 주세요.', github: '보관함이 잠시 답하지 않아요. 조금 뒤 저절로 다시 해요.', busy: '여럿이 함께 저장하고 있어 잠시 뒤 다시 해요.' };
function psOffErr() { return Object.assign(new Error('인터넷이 없거나 서버가 멈춰 있어요.'), { off: true, code: 'off' }); }
async function psJson(path, o, me) { const r = await psApi(path, o, me); try { return await r.json(); } catch (e) { throw psOffErr(); } }   // 463번: 답을 받다가 끊기거나 와이파이 로그인 화면이 대신 온 것도 '인터넷 없음'으로(전에는 다시 올리지 않았음)
async function psApi(path, o, me) {
  o = o || {}; me = me || PS.me; const H = {}; if (me && me.code) H.Authorization = 'Bearer ' + me.code; if (o.body) H['Content-Type'] = 'application/json';
  const ac = typeof AbortController === 'function' ? new AbortController() : null, tm = ac && setTimeout(() => ac.abort(), PS_WAIT_MS);   // 463번: 답이 없는 인터넷(연결만 된 와이파이)에서 끝없이 기다리지 않게 — 답이 오기 시작하면 한도 없음
  let r; try { r = await fetch((o.srv || me.srv) + path, { method: o.method || 'GET', headers: H, body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store', signal: ac ? ac.signal : undefined }); }
  catch (e) { throw psOffErr(); } finally { clearTimeout(tm); }
  if (r.ok) return r;
  let j = null; try { j = await r.json(); } catch (e) {}
  const c = (j && j.error) || '';   // 모르는 답(서버가 잠시 멈춤·하루 한도)은 '이어지면 다시'로
  throw Object.assign(new Error(PS_ERR[c] || '서버가 답하지 않아요. 조금 뒤 저절로 다시 해요.'), { code: c || 'off', off: !c || c === 'github' || c === 'busy' || c === 'error', status: r.status, now: j && j.now });
}
function psParse(t) {   // 초대 링크(또는 링크가 든 글) → { code, srv }
  const m = /#join=([\w-]{20,200})\.([a-z0-9][a-z0-9.-]*\.[a-z]{2,})(?![\w.-])/i.exec(String(t || '').trim()); return m ? { code: m[1], srv: 'https://' + m[2].toLowerCase() } : null;
}
// 파트장이 서버에 물은 답(libApi): 초대가 끝났거나 단원으로 바뀌었으면 화면을 바꿈
async function psLeadRes(r) {
  if (r.ok || ![401, 403, 404].includes(r.status)) return r; let j = null; try { j = await r.clone().json(); } catch (e) {} const c = j && j.error, me = PS.me; if (c !== 'invite' && c !== 'not-leader') return r;
  setTimeout(() => { if (PS.me === me && psLead()) { if (c === 'invite') PS.gone = true; else { me.leader = false; psLs('me', me); } psTurn(); } }, 0); return r;
}
// 파트장 화면(관리자와 같음) ↔ 단원 화면을 갈아탐
function psTurn() {
  LIB.at = 0; LIB.err = ''; LIB.code = 0; if (!psLead()) { clearTimeout(LIB.timer); LIB.timer = 0; LIB.cur = null; PS.ap = ''; $('psAdmin').hidden = true; } else { PS.cur = null; libLs('bad', null); }
  LIB.song = null; ghSaveVis(); libTopbar(); libTab(''); if (psLead()) { libLoad(true); psFlush(); } else if (psOn()) psLoad(true);
}
function psLeadLoaded() { psGuide(); psMe(); }
async function psMe() {   // 이름·악기·역할이 바뀌었는지(앱을 연 뒤 한 번)
  const me = PS.me; if (PS.meAt && PS.meAt === me) return; PS.meAt = me; let j; try { j = await psJson('/me'); } catch (e) { PS.meAt = null; if (PS.me === me && psGone(e)) psTurn(); return; }
  if (PS.me !== me || !j || !j.id) return; const was = psLead(); Object.assign(me, { name: String(j.name || me.name), inst: PS_CLS.INSTS.includes(j.inst) ? j.inst : me.inst, leader: !!j.leader, sv: +j.v || 0 }); psLs('me', me); psWhoSync(); if (was !== psLead()) psTurn();
}
function psGone(e) { if (e && e.code === 'invite' && PS.me) { PS.gone = true; return true; } return false; }
function psLoad(force) {
  if (!psOn()) return Promise.resolve(); if (PS.busy) return PS.busy;
  if (!PS.list.length) { const c = psLsJ('list'); if (c && c.id === PS.me.id && Array.isArray(c.songs)) { PS.list = c.songs; PS.listAt = c.at; } }
  if (!force && PS.at && Date.now() - PS.at < 60000) { psRender(); return Promise.resolve(); }
  PS.busy = (async () => {
    const me = PS.me;
    try {
      const j = await psJson('/songs'); if (PS.me !== me) return;
      const first = !psLs('seen'); Object.assign(me, { id: j.me.id, name: j.me.name, inst: j.me.inst, leader: !!j.me.leader, sv: +j.v || 0 }); psLs('me', me);
      PS.list = (Array.isArray(j.songs) ? j.songs : []).filter(s => s && s.folder && Array.isArray(s.files)); if (PS.dels.length) for (const s of PS.list) s.edits = (s.edits || []).filter(e => !PS.dels.includes(e.id)); for (const l of Object.values(psLinks())) if (l.uid === me.id && l.base && l.at > Date.now() - 90000) psOverlay(l);   // 방금 저장한 것은 목록에 늦게 나올 수 있음
      PS.v = +j.v || 1; PS.at = PS.listAt = Date.now(); PS.err = ''; PS.off = false; PS.gone = false; psCurSync();   // 463번: off·gone을 되돌리는 글이 주석 뒤에 있어, 한 번 끊기거나 막힌 뒤에는 다시 이어져도 저장을 올리지 않았음
      if (first) psLs('seen', PS.list.reduce((o, s) => { for (const f of s.files) o[f.id] = 1; return o; }, {}));
      psListKeep();
    } catch (e) { if (PS.me !== me) return; PS.err = e.message; PS.off = !!e.off; psGone(e); }
    finally { try { await libCachedKeys(); } catch (e) {} PS.busy = null; if (psLead()) { if (!PS.join) psTurn(); } else if (LIB.tab && !PS.join) psTab(LIB.tab); else psRender(); }
    if (PS.me !== me) { if (psOn()) psLoad(true); return; }   // 463번: 받는 사이에 다른 사람 링크로 바뀜 → 그 사람 목록을 새로
    if (psLead()) return; psGuide(); psEdsLoad(); if (!PS.err) psFlush();
  })();
  psRender(); return PS.busy;
}
function psListKeep() { if (PS.me && PS.at) psLs('list', { id: PS.me.id, at: PS.at, songs: PS.list }); }   // 463번: 저장·지운 뒤에도 — 인터넷 없이 다시 열 때 옛 목록의 옛 편집본으로 되돌아가지 않게
// 열어 둔 악보의 저장 허용을 새 목록에 맞춤. 원본이 새 악보로 바뀌었으면 old(새 이름으로 저장할 자리가 없음)
function psCurSync() {
  const c = PS.cur, s = c && PS.list.find(x => x.folder === c.song); if (!s) return; const f = s.files.find(x => x.id === c.file.id);
  c.file = f ? Object.assign({}, c.file, { save: f.save, old: undefined, by: undefined }) : Object.assign({}, c.file, { save: '', old: 1 });
}
// 편집본 내용(번호 = 내용의 sha라 바뀌지 않음): 메모리 → 이 기기 → 서버
async function psRec(id) {
  if (PS.recs.has(id)) return PS.recs.get(id);
  let R = null; try { R = await sessTx('readonly', st => st.get('me:' + id)); } catch (e) {}
  if (!R) { R = await psJson('/edit/' + id); if (!R || R.format !== 'scoreworks-member-edit' || !R.data) R = { bad: true }; else try { await sessTx('readwrite', st => st.put(R, 'me:' + id)); } catch (e) {} }
  PS.recs.set(id, R); return R;
}
function psRecPut(id, R) { PS.recs.set(id, R); sessTx('readwrite', st => st.put(R, 'me:' + id)).catch(() => {}); }
async function psEdsLoad() {   // 목록에 보일 것(누구 것·고친 음 수·때)을 넷씩 받음. 이제 없는 것은 이 기기에서 지움
  if (PS.edsBusy || !psOn()) return; PS.edsBusy = true;
  try {
    const ids = PS.list.flatMap(s => s.edits || []).map(e => e.id).filter(id => !PS.recs.has(id)); let n = 0;
    const run = async () => { while (ids.length) { const id = ids.shift(); try { await psRec(id); n++; } catch (e) { if (e.code === 'none') PS.recs.set(id, { bad: true }); else ids.length = 0; } } };
    await Promise.all([run(), run(), run(), run()]); if (n) psRender();
    if (PS.at && !PS.err) { const keep = new Set(PS.list.flatMap(s => s.edits || []).map(e => e.id).concat(Object.values(psLinks()).map(l => l.base))); const ks = await sessTx('readonly', st => st.getAllKeys(IDBKeyRange.bound('me:', 'me:\uffff'))); const old = (ks || []).filter(k => !keep.has(String(k).slice(3))); if (old.length) await sessTx('readwrite', st => { for (const k of old) st.delete(k); }); }
  } catch (e) {} finally { PS.edsBusy = false; }
}
async function psFile(f, prog) {
  let v = null; try { v = await sessTx('readonly', st => st.get('lf:' + f.id)); } catch (e) {}
  if (v && v.data) { if (prog) prog(1); return new File([v.data], f.name, { type: libMime(f.name) }); }
  const r = await psApi('/file/' + f.id + (f.by ? '?edit=' + f.by : '')); let data;
  try { if (r.body && r.body.getReader && prog) { const rd = r.body.getReader(), P = []; let got = 0; for (;;) { const x = await rd.read(); if (x.done) break; P.push(x.value); got += x.value.length; prog(f.size ? Math.min(1, got / f.size) : 0); } data = await new Blob(P).arrayBuffer(); } else data = await r.arrayBuffer(); } catch (e) { throw psOffErr(); }
  if (!data.byteLength || (f.size && data.byteLength !== f.size)) throw psOffErr();   // 463번: 받다가 잘린 파일을 기억하지 않게(다음부터 깨진 악보가 열림)
  try { await libPut({ sha: f.id, name: f.name }, data); } catch (e) { console.warn('악보 기억', e); }
  return new File([data], f.name, { type: libMime(f.name) });
}

// ---------- 내 편집본 ↔ 서버 ----------
// links[이 기기 편집본 번호] = { uid 누구, song, inst, file, fileId, fp, key, who 적은 이름, name 저장된 이름, base 맞춘 편집본 번호, js 맞춘 내용 표, pend 올릴 것, del 지울 것, at }
function psLinks() { if (!PS.links) { PS.links = psLsJ('links') || {}; PS.linkKs = new Set(Object.keys(PS.links)); } return PS.links; }
function psLinksSave() {   // 463번: 다른 창(탭)에서 새로 저장한 것의 기록을 지우지 않게 — 이 창이 모르던 것은 받아들이고, 이 창에서 지운 것만 뺌
  const L = psLinks(); for (const [k, l] of Object.entries(psLsJ('links') || {})) if (!L[k] && !PS.linkKs.has(k)) L[k] = l; PS.linkKs = new Set(Object.keys(L)); psLs('links', L);
}
function psPend() { const id = PS.me && PS.me.id; return Object.values(psLinks()).filter(l => l.uid === id && (l.pend || l.del)).length; }
function psCur() { return psOn() && PS.cur && state.score && settingsKey() === PS.cur.key ? PS.cur : null; }
// 이 파일을 고쳐 저장하면 들어갈 자리(내 악기 | 허용받은 악기·'총보'), 저장할 수 없으면 ''. 서버가 파일마다 알려 줌(save) — 예전 서버면 내 악기만
function psSaveIn(f) { return !f || !PS.me ? '' : typeof f.save === 'string' ? f.save : !f.full && (f.insts || []).includes(PS.me.inst) ? PS.me.inst : ''; }
function psCanSave(f) { return !!psSaveIn(f); }
function psLinkOf(ed) { const l = psLinks()[ed]; return l && PS.me && l.uid === PS.me.id && !l.del ? l : null; }
function psForeign(id) { return /^m-/.test(String(id || '')); }
function psMemoGet(key) { let o = null; try { o = JSON.parse(localStorage.getItem(MEMO.key + key) || 'null'); } catch (e) {} const r = { memos: (o && o.memos) || {} }; if (o && o.inks) r.inks = o.inks; if (o && o.at) r.memosAt = o.at; return r; }
function psMemoSet(key, S) {   // 편집본에서 온 메모·필기(그 악보를 열어 두었으면 화면에도)
  const memos = memoClean(S.memos || {}), inks = inkClean(S.inks || {}), at = S.memosAt || new Date().toISOString();
  if (state.score && settingsKey() === key) { if (MEMO.mode || MEMO.ed) return; state.memos = memos; state.inks = inks; INK.undo = []; INK.ver++; MEMO.at = at; memoStore(); memoRefresh(); writeSettings(false); return; }
  try { const o = { at, memos }; if (Object.keys(inks).length) o.inks = inks; localStorage.setItem(MEMO.key + key, JSON.stringify(o)); } catch (e) {}
}
function psData(l, ed) {
  const e = edRec(l.fp).E[ed]; if (!edLive(e)) return null; const M = psMemoGet(l.key), d = { fp: l.fp, title: e.title || '', lines: libClone(e.lines) || {} };
  if (M.memosAt) { d.memos = M.memos; d.memosAt = M.memosAt; if (M.inks) d.inks = M.inks; } return d;
}
const psHash = d => ghHash({ l: d.lines, m: d.memos || {}, i: d.inks || {} });
function psOverlay(l) { const s = PS.list.find(x => x.folder === l.song); if (!s || (s.save && !l.del && !s.save.includes(l.inst))) return; s.edits = (s.edits || []).filter(e => !(e.inst === l.inst && e.name === l.name)); if (!l.del) s.edits.push({ id: l.base, name: l.name, inst: l.inst, size: 0 }); s.edits.sort((a, b) => a.name.localeCompare(b.name, 'ko')); psListKeep(); }
function psDirty() {
  if (!psOn() || PS.applying) return; const c = psCur(), l = c && psLinkOf(state.edId); if (!l) { libChip(); return; }
  const d = psData(l, state.edId); if (!d || (!l.pend && psHash(d) === l.js)) return;
  l.pend = 1; psLinksSave(); psState('wait'); clearTimeout(PS.t); PS.t = setTimeout(psFlush, PS_SAVE_MS);
}
function psState(st, msg) { PS.st = st; PS.stEd = state.edId; PS.stMsg = msg || ''; if (st === 'ok') PS.stAt = Date.now(); libChip(); if (!$('libPop').hidden) psPopRender(); }
function psFlush() {
  clearTimeout(PS.t); PS.t = 0; if (!(psOn() || psLead()) || PS.gone) return Promise.resolve(); if (PS.flushing) { PS.again = true; return PS.flushing; }
  return PS.flushing = (async () => {
    await null; let er = null;   // (할 일이 없어 바로 끝나도 아래 PS.flushing = null이 대입 뒤에 오게)
    for (const [ed, l] of Object.entries(psLinks())) {
      if (!PS.me || l.uid !== PS.me.id || !(l.pend || l.del)) continue; if (l.del && l.after) { const a = psLinks()[l.after]; if (a && !a.base) continue; }   // 463번: 이름 바꾸기 — 새 이름이 올라간 뒤에만 앞 이름 것을 지움
      const on = () => psCur() && state.edId === ed; if (on()) psState('busy');
      try { await psPush(ed, l); psLinksSave(); if (on()) psState(l.pend ? 'wait' : 'ok'); }
      catch (e) { er = e; psLinksSave(); psGone(e); if (on()) psState(e.off ? 'pend' : 'err', e.off ? '인터넷이 없거나 서버가 멈춰 이 기기에 두었어요. 이어지면 저절로 올려요.' : e.message + ' 고친 것은 이 기기에 그대로 있어요.'); if (e.off || e.code === 'invite') break; }
    }
    PS.flushing = null; const more = PS.again; PS.again = false;
    clearTimeout(PS.retry); if (er && (er.off || /^(token|no-token|roster)$/.test(er.code))) PS.retry = setTimeout(psFlush, er.off ? 60000 : 300000);   // 463번: 서버의 토큰 문제는 관리자가 고치면 저절로 이어지게
    else if (!er && (more || psPend())) PS.t = setTimeout(psFlush, PS_SAVE_MS);
    psRenderSoft();
  })();
}
// 463번: 새로 올리다 답을 못 받고 끊긴 것(l.sent = 그때 보낸 내용) — 실은 저장되었으면 그것을 내 것으로 이음(전에는 같은 것이 '… 2'로 하나 더 생겼음)
async function psAdopt(l) {
  const j = await psJson('/songs'), s = (j.songs || []).find(x => x.folder === l.song), used = new Set(Object.values(psLinks()).map(x => x.base)); for (const e of (s && s.edits) || []) { if (e.inst !== l.inst || used.has(e.id)) continue; let R; try { R = await psRec(e.id); } catch (x) { if (x.code === 'none') continue; throw x; } if (psWasSent(l, R)) { l.base = e.id; psNamed(l, e.name); return true; } } delete l.sent; return false;
}
const psWasSent = (l, R) => !!(l.sent && !l.base && psMineRec(R) && R.fileId === l.fileId && psHash(R.data) === l.sent);
function psNamed(l, name) { if (l.name === name) return; l.name = name; const ed = Object.keys(psLinks()).find(k => psLinks()[k] === l), e = ed && edRec(l.fp).E[ed]; if (edLive(e)) { e.name = name; try { edStore(l.fp); } catch (x) {} edBar(); } }
async function psPush(ed, l) {
  if (l.del) { try { await psApi('/edit', { method: 'DELETE', body: { song: l.song, edit: l.name, inst: l.inst } }); } catch (e) { if (e.code !== 'none') throw e; } PS.dels.push(l.base); psOverlay(l); delete psLinks()[ed]; return; }
  let gone = '';
  for (let n = 0; ; n++) {
    const d = psData(l, ed); if (!d) { delete psLinks()[ed]; return; }
    const h = psHash(d); l.cut = 0; if (JSON.stringify(d).length > 380000 && d.inks) { delete d.inks; l.cut = 1; }   // 펜 필기가 아주 많으면 필기는 이 기기에만
    let j; try { if (!l.base && l.sent && await psAdopt(l)) continue; if (!l.base) { l.sent = psHash(d); psLinksSave(); } j = await psJson('/edit', { method: 'PUT', body: Object.assign({ song: l.song, file: l.fileId, name: l.who, data: d }, l.base ? { edit: l.name, base: l.base, inst: l.inst } : {}) }); }
    catch (e) {
      if (n > 3) throw e;
      if (e.code === 'changed' && e.now) { const R = await psRec(e.now); if (R.bad) throw e; await psMergeIn(ed, l, R); l.base = e.now; continue; }   // 내 다른 기기에서 먼저 저장함 → 마디마다 합쳐 다시
      if (e.code === 'none' && l.base) { gone = l.base; l.base = ''; delete l.sent; continue; }   // 다른 기기에서 지웠는데 여기서 더 고침 → 새로 저장
      if (gone) l.base = gone; throw e;   // 곡이 숨겨진 것이면 다시 보일 때 이어서
    }
    psRecPut(j.id, { format: 'scoreworks-member-edit', v: 1, song: l.song, file: l.file, fileId: l.fileId, inst: l.inst, name: j.name, by: PS.me.id, who: PS.me.name, at: new Date().toISOString(), data: d });
    const was = l.name; l.base = j.id; l.js = h; l.at = Date.now(); delete l.sent; if (j.name !== was) { l.name = j.name; psOverlay(Object.assign({}, l, { name: was, del: 1 })); const e = edRec(l.fp).E[ed]; if (edLive(e)) { e.name = j.name; try { edStore(l.fp); } catch (x) {} edBar(); } }
    psOverlay(l); const now = psData(l, ed); l.pend = now && psHash(now) !== h ? 1 : 0;
    if (l.cut && !l.cutTold) { l.cutTold = 1; showMsg('펜 필기가 많아 악보함에는 음과 메모만 올렸어요. 필기는 이 기기에 그대로 있어요.'); }
    return;
  }
}
// 서버의 내 편집본(R)을 이 기기 것에 합침: 맞춘 뒤 이 기기에서 더 고친 마디·메모는 그대로
async function psMergeIn(ed, l, R) {
  let B = null; if (l.base) try { B = await psRec(l.base); } catch (e) {} B = (B && B.data) || {}; const e = edRec(l.fp).E[ed]; if (!edLive(e)) return 0;
  const here = state.edId === ed && edFps().includes(l.fp); if (here) libUndoPatch(l.fp, B.lines || {}, R.data.lines || {});
  let n = libPatch(e.lines, B.lines || {}, R.data.lines || {}, true); try { edStore(l.fp); } catch (x) {}
  const L = psMemoGet(l.key), m = libSetMerge({ memos: R.data.memos || {}, inks: R.data.inks || {}, memosAt: R.data.memosAt }, { memos: B.memos || {}, inks: B.inks || {} }, { memos: L.memos, inks: L.inks || {}, memosAt: L.memosAt });
  PS.applying = true; try { if (libMemoJs(m.S) !== libMemoJs(L)) { psMemoSet(l.key, m.S); n++; } if (here && n) reapplyEdits(); } finally { PS.applying = false; }
  return n;
}
const psStale = (s, R) => !!R && !R.bad && !s.files.some(f => f.id === R.fileId);   // 원본이 새 악보로 바뀌기 전에 만든 편집본
const psMineRec = R => !!(R && !R.bad && PS.me && R.by === PS.me.id);
const psFid = (s, e) => 'm-' + ghHash([s, e.inst, e.name]).split('-')[0];
function psEds(s) { return (s.edits || []).map(e => ({ e, R: PS.recs.get(e.id) || null })).filter(x => !(x.R && x.R.bad)); }
function psEdText(x, mine) { const R = x.R; if (!R) return '받는 중…'; const n = countEdits(R.data), m = Object.keys(R.data.memos || {}).length, i = Object.keys(R.data.inks || {}).length; return [mine ? '내 것' : '', n ? `음 ${n}곳` : '고친 음 없음', mine && (m || i) ? '메모 ' + (m + i) : '', libWhen(R.at)].filter(Boolean).join(' · '); }

// ---------- 열기 ----------
async function psOpen(s, f, o) {   // o: { ed: 편집본(목록의 것) | '' 원본 | 없으면 마지막에 보던 것, perform }
  if (PS.opening) return; o = o || {}; PS.opening = true;
  try {
    stop(); const sm = document.querySelector('#psView .lib-smsg'); if (sm) sm.textContent = '';
    loadProgEnd(); loadProg(0, '악보함에서 받는 중…'); const file = await psFile(f, p => loadProg(0.98 * p, `악보함에서 받는 중… ${f.name}`)); loadProgEnd();
    try { autoSaveFlush(); } catch (e) {} if (psPend()) psFlush();
    PS.pending = true; PS.cur = null; setFiles(false); state.edWant = null;
    if (f.full || !isPdf(file)) await loadFullPdf([file]); else { if (state.score && state.score.isComposite) resetEmpty('', true); await loadPartPdfs([file]); }
    if (!state.score) return;
    const key = settingsKey(); PS.cur = { song: s.folder, file: f, key, fp: edFps()[0] || '' }; psKeyMap(key, s.folder, f); { const o2 = psLsJ('seen') || {}; if (!o2[f.id]) { o2[f.id] = 1; psLs('seen', o2); } }
    await psInstall(o.ed); psState(psLinkOf(state.edId) && psLinkOf(state.edId).pend ? 'wait' : 'ok');
    showMsg(`'${f.name}'을(를) 열었습니다` + (state.edId && state.edId !== ED_DRAFT ? ` · 편집본 '${edNameOf(state.edId)}'` : ' · 원본') + '.');
    if (o.perform) { libTopbar(); await pfEnter(); }
  } catch (e) { loadProgEnd(); const m = e.off ? '아직 이 기기에 받아 두지 않은 악보예요. 인터넷이 되면 다시 열어 주세요.' : e.message || '악보를 열지 못했습니다.'; psGone(e); psRender(); const sm = document.querySelector('#psView .lib-smsg'); if (sm) sm.textContent = m; showMsg(m); }
  finally { PS.opening = false; PS.pending = false; libTopbar(); }
}
function psKeyMap(key, song, f) { const M = psLsJ('keys') || {}; delete M[key]; M[key] = { song, id: f.id, name: f.name, full: !!f.full, insts: f.insts || [], by: f.by, save: f.save, old: f.old }; const ks = Object.keys(M); for (const k of ks.slice(0, Math.max(0, ks.length - 200))) delete M[k]; psLs('keys', M); }
function psAfterLoad() {   // 새로 고침·최근 연 악보로 다시 연 것: 다시 악보함 곡으로 이음
  if (PS.join) { setTimeout(() => { if (PS.join) { setFiles(true); libTab('lib'); } }, 0); return; }   // 초대 링크로 들어왔는데 보던 악보가 다시 열림
  if (!psOn() || PS.pending) return; const key = settingsKey(), K = key && (psLsJ('keys') || {})[key]; if (!K) { if (PS.cur && PS.cur.key !== key) PS.cur = null; return; } if (PS.cur && PS.cur.key === key) return;
  const c = PS.cur = { song: K.song, file: { id: K.id, name: K.name, full: K.full, insts: K.insts, by: K.by, save: K.save, old: K.old }, key, fp: edFps()[0] || '' };
  psLoad(false).then(() => { psCurSync(); if (PS.cur === c && psCur()) return psInstall(undefined).then(() => psState(psPend() ? 'wait' : 'ok')); }).catch(() => {});
}
// 이 악보로 만든 편집본들을 이 기기 기록에 넣음(내 것은 이어서 고칠 수 있게, 다른 사람 것은 보기만)
async function psInstall(want) {
  const c = psCur(), s = c && PS.list.find(x => x.folder === c.song); if (!c || !c.fp) return; const fp = c.fp, r = edRec(fp), L = psLinks(), seen = new Set(), fresh = PS.at && !PS.err; let pick = want === '' ? '' : null, ch = 0, miss = false;
  PS.applying = true;
  try {
    for (const e of (s && s.edits) || []) {
      let R; try { R = await psRec(e.id); } catch (x) { miss = true; continue; } if (psCur() !== c) return; if (R.bad || R.fileId !== c.file.id || R.data.fp !== fp) continue;
      let id;
      if (psMineRec(R)) {
        id = Object.keys(L).find(k => L[k].uid === PS.me.id && L[k].song === c.song && L[k].inst === e.inst && L[k].name === e.name) || Object.keys(L).find(k => L[k].uid === PS.me.id && L[k].song === c.song && L[k].inst === e.inst && psWasSent(L[k], R)); if (id && L[id].del) continue; if (id) psNamed(L[id], e.name);
        if (!id || !edLive(r.E[id])) { if (id) delete L[id]; id = edNewId() + ch; r.E[id] = { name: e.name, title: R.data.title || '', file: R.file, updated: R.at, lines: libClone(R.data.lines) || {} }; L[id] = { uid: PS.me.id, song: c.song, inst: e.inst, file: R.file, fileId: R.fileId, fp, key: c.key, who: PS.me.name, name: e.name, base: '', js: '', pend: 0, at: 0 }; }
        const l = L[id]; if (l.base !== e.id && (fresh || !l.base)) {   // 463번: 목록을 새로 못 받았으면(인터넷 없음) 옛 목록의 옛 편집본으로 되돌리지 않음
          const upd = !l.pend; await psMergeIn(id, l, R); l.base = e.id; l.js = psHash(R.data); const d = psData(l, id); l.pend = d && psHash(d) !== l.js ? 1 : 0; if (upd && edLive(r.E[id])) r.E[id].updated = R.at; ch++; }
      } else {
        id = psFid(c.song, e); const js = JSON.stringify(R.data.lines || {}); if (!edLive(r.E[id]) || r.E[id].orig !== js) { r.E[id] = { name: e.name, title: R.data.title || '', file: R.file, lines: JSON.parse(js), orig: js, rcv: 1 }; ch++; if (state.edId === id) pick = pick == null ? id : pick; }
        Object.assign(r.E[id], { by: R.who || '', who: R.who || '', updated: R.at, at0: R.at });
      }
      seen.add(id); if (want && want.id === e.id) pick = id;
    }
    if (s && fresh && !miss) for (const id of Object.keys(r.E)) {   // 지운 것·이제 안 보이는 것
      if (seen.has(id)) continue; const l = L[id]; if (!psForeign(id) && !(l && l.uid === PS.me.id && l.base && !l.pend && l.at < Date.now() - 90000 && l.fileId === c.file.id)) continue;
      if (state.edId === id) pick = pick == null ? '' : pick; delete r.E[id]; if (l) delete L[id]; if (r.cur === id) r.cur = ''; ch++;
    }
    psLinksSave(); edAllStore();
    if (pick != null && pick !== state.edId) edSwitch(pick, true); else if (ch) reapplyEdits();
    edBar();
  } finally { PS.applying = false; }
  if (psPend()) { clearTimeout(PS.t); PS.t = setTimeout(psFlush, 300); }
}
// 다른 사람 편집본을 보다가 고치면: 그 사람 것은 그대로 두고 지금 모습에서 새 임시 편집 시작(saveEdits → edSettle 맨 앞에서)
function psFork() {
  const id = state.edId; if (!psForeign(id)) return; const fps = edFps();
  if (!fps.some(fp => { const e = edRec(fp).E[id]; return edLive(e) && libJs(e.lines) !== libJs(JSON.parse(e.orig || '{}')); })) return;
  const who = fps.map(fp => (edRec(fp).E[id] || {}).who).find(Boolean) || '다른 단원', kept = fps.some(fp => countEdits(edRec(fp).E[ED_DRAFT])) ? edDraftKeep() : '';
  for (const fp of fps) { const r = edRec(fp), e = r.E[id]; if (!edLive(e)) continue; r.E[ED_DRAFT] = { lines: e.lines, title: e.title, file: e.file, updated: new Date().toISOString() }; e.lines = JSON.parse(e.orig || '{}'); e.by = e.who || ''; e.updated = e.at0 || e.updated; r.cur = ED_DRAFT; edStore(fp); }
  state.edId = ED_DRAFT; state.edSet = true;
  setTimeout(() => showMsg(`${who}의 편집본은 그대로 두고, 지금 모습에서 새로 고치는 중입니다. 다 고쳤으면 [저장]을 눌러 주세요.` + (kept ? ` 전에 고치다 둔 것은 '${kept}'(으)로 두었습니다.` : '')), 60);
}

// ---------- 이름 붙여 저장 ----------
function psSheet(title, label) {
  const back = tipNode('div', 'edit-back ps-back'), dlg = tipNode('div', 'edit-dlg ps-dlg'); dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-label', label || title);
  const close = () => { back.remove(); document.removeEventListener('keydown', esc, true); }, esc = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } }; back.psClose = close;
  back.addEventListener('click', ev => { if (ev.target === back) close(); }); document.addEventListener('keydown', esc, true); if (title) dlg.append(tipNode('h2', '', title)); back.append(dlg); document.body.append(back); return { dlg, close };
}
function psFullName(c, who, but) {
  const b = `${PS_CLS.stemOf(c.file.name)}_${who}`, s = PS.list.find(x => x.folder === c.song), has = new Set(((s && s.edits) || []).filter(e => e.inst === psSaveIn(c.file)).map(e => e.name).concat(Object.values(edRec(c.fp).E).filter(edLive).map(e => e.name || '')).filter(n => n !== but).map(n => n.toLowerCase()));
  let n = b, k = 2; while (has.has(n.toLowerCase())) n = `${b} ${k++}`; return { name: n, n: n === b ? 0 : k - 1 };
}
function psNameAsk(o) {   // o: { title, text, ok, but, done(적은 이름, 저장되는 이름) }
  const c = psCur(), { dlg, close } = psSheet(o.title), inp = document.createElement('input'), lb = tipNode('label', 'ps-l', '이름'), pv = tipNode('div', 'ps-pv'), nm = tipNode('b', '', ''), ms = tipNode('p', 'ps-m', ''), ft = tipNode('div', 'ps-ft');
  inp.type = 'text'; inp.id = 'psName'; inp.maxLength = 20; inp.autocomplete = 'off'; inp.spellcheck = false; inp.value = psLs('who') || PS.me.name; lb.htmlFor = 'psName'; ms.setAttribute('role', 'status'); pv.append(tipNode('span', '', '저장되는 이름'), nm);
  const no = psBtn('btn', '', '취소', close), ok = psBtn('btn primary', '', o.ok || '저장', () => go()); ok.id = 'psNameOk';
  const sync = () => { const w = PS_CLS.cleanName(inp.value), F = psFullName(c, w || '이름', o.but); nm.textContent = F.name; ok.disabled = !w; ok.textContent = F.n && w ? `'${w} ${F.n}'(으)로 저장` : o.ok || '저장'; ms.textContent = !w ? '이름을 적어 주세요.' : F.n ? `${w} 이름으로 저장된 악보가 이미 있어요. 덮어쓰지 않고 번호를 붙여 저장해요.` : psLs('who') ? '이 기기에 이름을 기억해 두어 다음부터는 적혀 있어요.' : '초대받은 이름이 적혀 있어요. 바꿔 적어도 돼요.'; return w && F.name; };
  const go = () => { const full = sync(), w = PS_CLS.cleanName(inp.value); if (!full) { inp.focus(); return; } psLs('who', w); close(); o.done(w, full); };
  inp.addEventListener('input', sync); inp.addEventListener('keydown', ev => { if (ev.key === 'Escape') { close(); return; } ev.stopPropagation(); if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); go(); } });
  if (o.text) dlg.append(tipNode('p', '', o.text)); ft.append(no, ok); dlg.append(lb, inp, pv, ms, ft); sync(); inp.focus(); inp.select();
}
function psAskSave(then, why) {   // edAskSave 맨 앞에서: 악보함의 내 악기 파트보면 '파일명_이름'으로 저장
  const c = psCur(); if (!c || !c.fp || !psCanSave(c.file) || PS.gone) return false; edPop(false);
  psNameAsk({ title: '내 이름을 붙여 저장', text: (why ? why + ' ' : '') + `원본은 그대로 두고, 고친 악보를 ${psSaveIn(c.file) === PS.me.inst ? PS.me.inst + ' ' : ''}악보함에 따로 저장해요.`, done: (who, full) => {
    const id = edSaveAs(full); if (!id) return;
    psLinks()[id] = { uid: PS.me.id, song: c.song, inst: psSaveIn(c.file), file: c.file.name, fileId: c.file.id, fp: c.fp, key: c.key, who, name: full, base: '', js: '', pend: 1, at: 0 }; psLinksSave(); psState('wait');
    psFlush().then(() => { const l = psLinkOf(id), n = (l && l.name) || full; showMsg(l && l.base ? `'${n}'(으)로 저장했어요. 이제 고치면 여기에 저절로 저장되고, 원본은 그대로예요.` : `'${n}'(으)로 이 기기에 저장했어요. 이어지면 악보함에 저절로 올려요.`); if (then) then(); });
  } });
  return true;
}
function psRename(ed) {
  const l = psLinkOf(ed), c = psCur(); if (!l || !c) return; edPop(false);
  psNameAsk({ title: '이름 바꾸기', ok: '바꾸기', but: l.name, done: async (who, full) => {
    if (full === l.name) return; const old = { ...l };
    if (PS.flushing) await PS.flushing; l.who = who; l.name = full; l.base = ''; delete l.sent; l.pend = 1; edRename(ed, full);
    if (old.base) psLinks()['x' + edNewId()] = { ...old, del: 1, pend: 0, after: ed };   // 새 이름으로 올린 뒤 앞 이름 것을 지움
    psLinksSave(); await psFlush(); showMsg(`이름을 '${l.name}'(으)로 바꿨어요.` + (l.base ? '' : ' 이어지면 악보함에도 바뀌어요.'));
  } });
}
function psDelete(ed) { const l = psLinkOf(ed); if (!l) return; if (l.base) { l.del = 1; l.pend = 0; } else delete psLinks()[ed]; psLinksSave(); edDelete(ed); psFlush(); }
async function psPdf() {   // [PDF 받기]: 원본은 받은 파일 그대로, 편집본은 고친 음으로 다시 그린 악보(인식 악보 인쇄 모양)
  const c = psCur(); edPop(false); if (!c) return;
  if (!state.edId) { try { libSaveBlob(await psFile(c.file), c.file.name); } catch (e) { showMsg(e.message); } return; }
  showMsg('고친 음으로 PDF를 만드는 중입니다…'); if (svSrcEff() !== 'rec') $('viewRec').click(); if (!prnOn()) prnSet(true);
  for (let i = 0; i < 100; i++) { await new Promise(r => setTimeout(r, 300)); if (PRN.lay && PRN.lay.rec && document.querySelector('#recWrap .rec-prn-page')) { await prnSave(); showMsg(`'${fileBase()}.pdf'로 저장했습니다.`); return; } }
  showMsg('PDF를 만들지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.');
}
// 곡 이름 옆 판(edPop)
function psEdSub(x) { if (!psCur()) return ''; const l = psLinkOf(x.id); return l ? '내 것 · 고치면 여기에 저절로 저장' : psForeign(x.id) ? [x.by, `음 ${x.n}곳`].filter(Boolean).join(' · ') : `음 ${x.n}곳 · 이 기기에만 있음`; }
function psEdActs(cur, btn) {
  const c = psCur(); if (!c) { if (!psForeign(cur)) return false; btn('관리자 편집본으로 복사', 'copy', () => edAskSave(), 'primary'); return true; }
  if (cur === ED_DRAFT) return false; const nm = edNameOf(cur);
  if (psLinkOf(cur)) { btn('PDF 받기', 'download', psPdf); if (!c.file.old) btn('이름 바꾸기', 'pencil', () => psRename(cur)); btn('지우기', 'trash-2', () => { if (!confirm(`'${nm}'을(를) 지울까요? 악보함에서도 지워집니다. 원본은 그대로 남습니다.`)) return; edPop(false); psDelete(cur); showMsg(`'${nm}'을(를) 지우고 원본으로 돌아왔습니다.`); }, 'ghost'); return true; }
  if (!cur || psForeign(cur)) { btn(cur || /\.pdf$/i.test(c.file.name) ? 'PDF 받기' : '악보 파일 받기', 'download', psPdf); if (psCanSave(c.file)) btn('내 이름으로 저장', 'save', () => edAskSave()); return true; }
  return false;
}
function psEdHint(cur) { const c = psCur(); if (!c) return ''; return psLinkOf(cur) ? `PDF도 ${edNameOf(cur)}.pdf로 받아져요.` : psForeign(cur) ? (psCanSave(c.file) ? '고치면 이 편집본은 그대로 두고 내 이름으로 새로 저장해요.' : '고치면 이 기기에만 남아요.') : !cur && c.file.old ? '원본이 새 악보로 바뀌기 전의 악보예요. 고치면 이 기기에만 남아요.' : !cur && !psCanSave(c.file) ? '이 악보는 열람만 돼요. 고치면 이 기기에만 남아요.' : ''; }
function psWhy() { const c = psCur(); return c && c.file.old ? '원본 악보가 새로 바뀌어, 예전 악보를 새 이름으로 고쳐 저장하면 이 기기에만 남아요. 악보함에 저장하려면 곡 페이지에서 새 악보를 열어 고쳐 주세요.' : c && !psCanSave(c.file) ? '이 악보는 열람만 허용되어 있어, 고친 것은 이 기기에만 남고 악보함에는 저장되지 않아요.' : ''; }
// 위 막대의 저장 표시(보관함 것과 같은 자리)
const psSt = l => PS.stEd === state.edId && PS.st && (PS.st !== 'ok' || !l.pend) ? PS.st : l.pend ? 'wait' : 'ok';   // 463번: 다른 편집본의 '저장 못 함'이 이어 보이지 않게
function psChip(b) {
  const c = psCur(), l = c && psLinkOf(state.edId); b.hidden = !l; document.body.classList.toggle('lib-cur', !!l); if (!l) { libPop(false); return; }
  const st = psSt(l), t = { ok: psBoxName() + '에 저장됨', wait: '곧 저장', busy: '저장 중…', pend: '올릴 것 있음', err: '저장 못 함' }[st];
  b.className = 'lib-chip-tb st-' + st; b.innerHTML = IC(LIB_ST[st][0]); b.append(tipNode('span', 'll', t)); b.title = (PS.stEd === state.edId && PS.stMsg) || t; b.setAttribute('aria-label', '악보함 저장 상태: ' + t);
}
function psPopRender() {
  const p = $('libPop'), l = psCur() && psLinkOf(state.edId); if (!l) { libPop(false); return; } p.textContent = ''; const st = psSt(l), hd = tipNode('div', 'lib-pop-h st-' + st), ic = tipNode('span', 'lib-pop-i'), tt = tipNode('div', ''); ic.innerHTML = IC((LIB_ST[st] || LIB_ST.ok)[0]);
  tt.append(tipNode('h2', '', { ok: psBoxName() + '에 저장됨', wait: '곧 저장해요', busy: '저장하는 중…', pend: '이 기기에 두었어요', err: '저장하지 못했어요' }[st] || ''), tipNode('span', 'lib-pop-s', l.name)); hd.append(ic, tt); p.append(hd);
  if (PS.stMsg && PS.stEd === state.edId) p.append(tipNode('p', 'lib-pop-m', PS.stMsg)); p.append(tipNode('p', 'lib-pop-n', `고치면 몇 초 뒤 저절로 저장해요. ${l.inst === '총보' ? '파트장과 관리자, 총보를 허용받은 단원이' : l.inst + ' 단원과 파트장, 관리자가'} 봐요.`));
  const r = tipNode('div', 'lib-pop-b'), sv = psBtn('btn', 'cloud-upload', '지금 저장', () => psFlush()); sv.disabled = st === 'busy' || !l.pend; r.append(sv, psBtn('btn ghost', 'folder-open', '곡 페이지', () => { libPop(false); psShow(PS.cur && PS.cur.song); })); p.append(r);
}

// ---------- 단원·파트장 화면 ----------
function psTab(t) {
  const join = !!PS.join; if (!t || join) t = join ? 'lib' : psLs('tab') || 'lib'; LIB.tab = t;
  document.body.classList.toggle('lib-on', !join); document.body.classList.toggle('lib-tab', t === 'lib'); document.body.classList.remove('lib-notok'); document.body.classList.toggle('ps-join', join);
  $('lvTabs').hidden = join; $('libView').hidden = true; $('psView').hidden = t !== 'lib'; $('lvLibAdmin').hidden = true;
  const lb = $('lvTabLib'); lb.innerHTML = IC('folder-open'); lb.append(' ' + psBoxName()); lb.setAttribute('aria-pressed', String(t === 'lib')); $('lvTabFiles').setAttribute('aria-pressed', String(t !== 'lib'));
  psWhoSync(); psRender();
}
function psWhoSync() { const b = $('psWho'); if (!b) return; const ld = psLead(), on = (psOn() || ld) && !PS.join; b.hidden = !on; document.body.classList.toggle('ps-on', on); document.body.classList.toggle('ps-lead', ld); if (on) { b.textContent = psWho(PS.me); b.classList.toggle('lead', !!PS.me.leader); b.title = '초대받은 사람 — 누르면 링크 바꾸기·나가기'; } }
function psShow(song) { setFiles(true); psLs('tab', null); PS.page = song && PS.list.some(s => s.folder === song) ? 'song' : 'home'; PS.song = PS.page === 'song' ? song : null; libTab('lib'); psLoad(false); psTop(); }
function psTop() { const v = $('loadView'); if (v) v.scrollTop = 0; try { if (document.body.classList.contains('welcome')) scrollTo(0, 0); } catch (e) {} }
function psRenderSoft() { const v = $('psView'); if (v && !v.hidden && !v.contains(document.activeElement && document.activeElement.tagName === 'INPUT' ? document.activeElement : null)) psRender(); }
function psRender() {
  const v = $('psView'); if (!v || v.hidden || !psUi()) return; v.textContent = '';
  if (PS.join) { psJoinRender(v); return; }
  if (PS.page === 'song') { const s = PS.list.find(x => x.folder === PS.song); if (s) { psSongRender(v, s); return; } PS.page = 'home'; }
  psHomeRender(v);
}
function psCard(ic, cls, h, p) { const c = tipNode('section', 'lib-box ps-card'), t = tipNode('div', 'ps-ch'); t.append(psIco(ic, cls), tipNode('h3', '', h)); c.append(t); if (p) c.append(tipNode('p', '', p)); return c; }
function psPasteBox(box, label) {
  const r = tipNode('div', 'ps-paste'), i = document.createElement('input'), m = tipNode('p', 'lib-tok-m', ''); i.type = 'text'; i.placeholder = '받은 초대 링크'; i.setAttribute('aria-label', '초대 링크'); i.autocomplete = 'off'; i.spellcheck = false; m.setAttribute('role', 'alert');
  const go = () => { const P = psParse(i.value); if (!P) { m.textContent = i.value.trim() ? '초대 링크가 아닌 것 같아요. 받은 링크를 통째로 붙여 넣어 주세요.' : '받은 초대 링크를 붙여 넣어 주세요.'; i.focus(); return; } psJoin(P); };
  i.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); go(); } }); r.append(i, psBtn('btn primary', '', label || '악보함 열기', go)); box.append(r, m); return i;
}
function psConcert() {
  const S = CC.S; if (!S || !S.songs || !S.songs.length) return []; const out = [];
  for (const x of S.songs) { const want = [ghNorm(x.title), ...String(x.file || '').split(',').map(ghNorm)].filter(v => v.length >= 2), s = PS.list.find(s => { const v = ghNorm(s.folder); return want.some(w => w === v || (w.length >= 3 && v.indexOf(w) >= 0) || (v.length >= 3 && w.indexOf(v) >= 0)); }); if (s && !out.includes(s)) out.push(s); }
  return out;
}
const psOwn = s => s.files.filter(f => !f.full && f.insts.includes(PS.me.inst));
const psMoreOf = s => [...new Set(s.files.filter(f => !f.insts.includes(PS.me.inst)).flatMap(f => f.full ? ['총보'] : f.insts))];   // 내 악기 말고 이 곡에서 허용받은 것
function psMain(s) { return psOwn(s)[0] || s.files.find(f => f.full) || s.files[0]; }
function psMy(s) { return psEds(s).filter(x => psMineRec(x.R) && !psStale(s, x.R)).sort((a, b) => String(b.R.at).localeCompare(String(a.R.at))); }
function psEdOpen(s, x, perform) { const R = x.R; if (!R) return; const f = s.files.find(f => f.id === R.fileId) || { id: R.fileId, name: R.file, size: 0, full: R.inst === '총보', insts: [R.inst], by: x.e.id, save: '', old: 1 }; psOpen(s, f, { ed: x.e, perform }); }
function psMyMain(s) { const o = psOwn(s).length; return psMy(s).filter(x => !o || x.e.inst === PS.me.inst); }   // ▶는 내 악기 것부터
function psPlay(s, perform) { const m = psMyMain(s)[0]; if (m) psEdOpen(s, m, perform); else psOpen(s, psMain(s), { ed: '', perform }); }
const psNo = f => PS.gone && !LIB.cached.has(f.id);   // 초대가 끝난 뒤: 받아 둔 것만
function psRow(s, n, card) {
  const f = psMain(s), li = tipNode('li', card ? 'lib-card ps-tc' : 'ps-row'), my = psMy(s).length, seen = psLsJ('seen') || {}, go = psBtn('lib-go', 'play', '', () => psPlay(s)), nm = f.name; go.setAttribute('aria-label', s.folder + ' 바로 열기'); go.title = psMyMain(s).length ? '내 편집본 열기' : '악보 열기'; go.disabled = psNo(f);
  const tx = tipNode('span', 'ps-rt'); tx.append(tipNode('b', 'lib-t', s.folder), tipNode('span', 'lib-f', nm)); const ch = tipNode('span', 'lib-chips');
  if (my) ch.append(psChipEl('pencil', '내 편집본 ' + my, 'ed')); const more = PS.me.leader ? [] : psMoreOf(s); if (more.length) ch.append(psChipEl('', '+ ' + more.join('·'), 'ps-mem')); if (s.files.some(f => !seen[f.id])) ch.append(psChipEl('', '새 악보', 'ps-new')); if (ch.childNodes.length) tx.append(ch);
  const m = tipNode('button', card ? 'lib-cv' : 'ps-rm'); m.type = 'button'; m.setAttribute('aria-label', s.folder + ' 곡 보기'); m.addEventListener('click', () => { PS.page = 'song'; PS.song = s.folder; psRender(); psTop(); });
  if (card) { const pg = tipNode('span', 'ps-pg'); pg.append(tipNode('span', 'lib-ct', s.folder)); for (let i = 0; i < 3; i++) pg.append(tipNode('span', 'lib-st')); if (n) pg.append(tipNode('span', 'lib-no', String(n))); m.append(pg); const w = tipNode('div', 'lib-cw'); w.append(m, go); li.append(w, tx); return li; }
  const ic = tipNode('span', 'lib-ric' + (n ? ' no' : '') + (LIB.cached.has(f.id) ? ' ok' : '')); if (n) ic.textContent = String(n); else ic.innerHTML = IC(LIB.cached.has(f.id) ? 'hard-drive-download' : 'file'); m.append(ic, tx); li.append(m, go); return li;
}
function psNotes(v) {   // 막히거나 달라진 때 알림 카드
  if (PS.gone) { const c = psCard('link', 'bad', '초대가 끝났거나 링크가 바뀌었어요', '이 링크로는 더 열 수 없어요. 계속 써야 하면 관리자에게 새 링크를 받아 주세요. 이 기기에 받아 둔 악보는 그대로 열려요.'), b = psBtn('btn', 'link', '새 링크 붙여 넣기', () => { b.remove(); psPasteBox(c, '악보함 열기').focus(); }); c.append(b); v.append(c); return; }
  const n = psPend();
  if (PS.err) { const c = psCard(PS.off ? 'cloud-off' : 'triangle-alert', 'warn', PS.off ? '인터넷이 없거나 서버가 멈췄어요' : '악보함을 열지 못했어요', PS.off ? '받아 둔 악보는 그대로 열려요. 저장한 것은 이 기기에 모아 두었다가 다시 이어지면 저절로 올려요.' : PS.err); if (n) c.append(psChipEl('cloud-upload', '올릴 것 ' + n, 'un')); c.append(psBtn('btn', 'refresh-cw', '다시 해 보기', () => psLoad(true))); v.append(c); }
  else if (n && !PS.flushing) { const c = tipNode('div', 'lib-msg'); c.append(`아직 올리지 않은 편집본이 ${n}개 있어요. `, psBtn('btn', 'cloud-upload', '지금 올리기', () => psFlush())); v.append(c); }
}
function psHomeRender(v) {
  psNotes(v); const L = PS.list, cc = psConcert(), rest = L.filter(s => !cc.includes(s)).sort((a, b) => a.folder.localeCompare(b.folder, 'ko')), wide = innerWidth >= 700;
  if (!L.length) { v.append(tipNode('div', 'lib-msg' + (PS.busy ? ' busy' : ''), PS.busy ? '악보함을 여는 중…' : PS.err ? '아직 받아 둔 목록이 없어요.' : `아직 볼 수 있는 ${PS.me.inst} 악보가 없어요. 관리자가 곡을 켜면 여기에 보여요.` + (PS.me.leader ? ' 관리자가 Cloudflare의 서버 코드를 새 것으로 바꾸면 켜지 않은 곡까지 모두 보여요.' : ''))); return; }
  if (cc.length) { const sec = tipNode('section', 'lib-sec'), h = tipNode('div', 'lib-sh'), d = ccDateText(CC.S.date); h.append(tipNode('h3', 'ps-h', CC.S.title || '이번 연주회')); if (d) { const c = tipNode('span', 'lib-cdate'); c.innerHTML = IC('calendar'); c.append(' ' + d); h.append(c); } const ul = tipNode('ol', wide ? 'ps-cards' : 'ps-list'); cc.forEach((s, i) => ul.append(psRow(s, i + 1, wide))); sec.append(h, ul); v.append(sec); }
  if (rest.length) {
    const sec = tipNode('section', 'lib-sec'), h = tipNode('div', 'lib-sh'); h.append(tipNode('h3', 'ps-h2', cc.length ? '다른 곡' : '곡'), tipNode('span', 'lib-n', rest.length + '곡')); const ul = tipNode('ul', 'ps-list');
    const draw = () => { const q = ghNorm(PS.q); ul.textContent = ''; for (const s of rest) if (!q || ghNorm(s.folder).includes(q)) ul.append(psRow(s, 0, false)); if (!ul.childNodes.length) ul.append(tipNode('li', 'lib-none', `'${PS.q}'(으)로 찾은 곡이 없습니다.`)); };
    if (rest.length > 8) { const q = tipNode('label', 'lib-q'), i = document.createElement('input'); q.innerHTML = IC('search'); i.type = 'search'; i.placeholder = '곡 이름으로 찾기'; i.value = PS.q; i.setAttribute('aria-label', '곡 찾기'); i.addEventListener('input', () => { PS.q = i.value; draw(); }); q.append(i); h.append(q); }
    draw(); sec.append(h, ul); v.append(sec);
  }
}
function psEdRow(s, x, all) {
  const mine = psMineRec(x.R), r = tipNode('div', 'lib-er ed' + (mine ? ' mine' : '')), t = tipNode('span', 'lib-et'); t.append(tipNode('b', '', x.e.name), tipNode('small', '', psEdText(x, mine) + (x.R && x.R.by === 'admin' ? ' · 관리자' : '')));
  const o = psBtn('btn', '', '열기', () => psEdOpen(s, x)); o.disabled = !x.R || (PS.gone && !LIB.cached.has(x.R.fileId)); o.setAttribute('aria-label', x.e.name + ' 열기'); r.append(psIco('pencil'), t, o); return r;
}
function psSongRender(v, s) {
  const me = PS.me, top = tipNode('nav', 'lib-crumb'), back = psBtn('lib-back', 'chevron-left', psBoxName(), () => { PS.page = 'home'; PS.song = null; psRender(); psTop(); }); top.append(back); v.append(top, tipNode('h2', 'lib-st2', s.folder)); psNotes(v);
  const my = psMy(s), own = psOwn(s), E = psEds(s).sort((a, b) => psMineRec(b.R) - psMineRec(a.R) || a.e.name.localeCompare(b.e.name, 'ko')), msg = tipNode('p', 'lib-smsg', '');
  for (const x of E.filter(x => psMineRec(x.R) && psStale(s, x.R))) {   // 원본이 새로 바뀐 뒤의 내 편집본
    const nf = s.files.find(f => f.name === x.R.file) || (x.e.inst === me.inst ? own[0] : null); if (!nf) continue; const c = psCard('file', 'ok', '원본 악보가 새로 바뀌었어요', `${nf.name}가 새로 왔어요. 내 편집본은 예전 악보로 만든 것이라 예전 악보와 함께 남아 있어요.`), b = tipNode('div', 'lib-act'); b.append(psBtn('btn primary', '', '새 악보 열기', () => psOpen(s, nf, { ed: '' })), psBtn('btn', '', '내 편집본 열기', () => psEdOpen(s, x))); c.append(b); v.append(c); break;
  }
  if (own.length || !me.leader) { const act = tipNode('div', 'lib-act'), f = psMain(s), a = psBtn('btn primary lib-main', 'play', psMyMain(s).length ? '내 편집본 열기' : me.leader ? me.inst + ' 파트보 열기' : '악보 열기', () => psPlay(s)), p = psBtn('btn', 'music', '연주모드', () => psPlay(s, true)); a.disabled = p.disabled = psNo(f); act.append(a, p); v.append(act); }
  if (me.leader && PS.v >= 2 && !PS.gone) { let act = v.querySelector(':scope > .lib-act'); if (!act) v.append(act = tipNode('div', 'lib-act')); act.append(psBtn('btn', 'users', '단원에게 허용', () => psGrantLeader(s))); }
  v.append(msg);
  const sec = (h, hint) => { const b = tipNode('section', 'lib-box lib-edb'), d = tipNode('div', 'lib-ph'); d.append(tipNode('h3', '', h)); if (hint) d.append(tipNode('span', 'lib-hint', hint)); b.append(d); v.append(b); return b; };
  const frow = (b, f, txt, pri) => { const r = tipNode('div', 'lib-er'), t = tipNode('span', 'lib-et'); t.append(tipNode('b', '', f.name), tipNode('small', '', txt + (LIB.cached.has(f.id) ? ' · 받아 둠' : ''))); const o = psBtn('btn' + (pri ? ' primary' : ''), pri ? 'play' : '', pri || '열기', () => psOpen(s, f, { ed: '' })); o.disabled = psNo(f); o.setAttribute('aria-label', f.name + ' 열기'); r.append(psIco('lock'), t, o); b.append(r); };
  if (me.leader) {
    const full = s.files.filter(f => f.full), parts = s.files.filter(f => !f.full); if (full.length) { const b = sec('총보'); for (const f of full) frow(b, f, psCanSave(f) ? '허용받음 · 고치면 내 이름으로 저장' : '고쳐도 바뀌지 않아요', '총보 열기'); }
    if (parts.length) { const b = sec('파트보', `${parts.length}개 · 모두 열 수 있어요`), g = tipNode('div', 'ps-tiles'); parts.sort((a, c) => psCanSave(c) - psCanSave(a) || a.name.localeCompare(c.name, 'ko', { numeric: true }));
      for (const f of parts) { const mine = psCanSave(f), t = tipNode('button', 'ps-tile' + (mine ? ' mine' : '')); t.type = 'button'; t.title = f.name; const same = parts.filter(x => x.insts.join() === f.insts.join()).length > 1, x = tipNode('span', ''); x.append(tipNode('b', '', !f.insts.length || same ? PS_CLS.stemOf(f.name) : f.insts.join('·')), tipNode('small', '', mine ? (f.insts.includes(me.inst) ? '내 악기' : '허용받음') + ' · 저장할 수 있음' : f.insts.length ? '열람' : '악기 확인 필요')); t.append(x); t.insertAdjacentHTML('beforeend', IC('play')); t.disabled = psNo(f); t.addEventListener('click', () => psOpen(s, f, { ed: '' })); g.append(t); } b.append(g); }
  } else {
    if (own.length) { const b = sec('원본 악보'); for (const f of own) frow(b, f, '고쳐도 바뀌지 않아요'); }
    const ex = s.files.filter(f => !own.includes(f)).sort((a, c) => c.full - a.full || a.name.localeCompare(c.name, 'ko')); if (ex.length) { const b = sec('허용받은 악보', '이 곡에서만'); for (const f of ex) frow(b, f, psCanSave(f) ? '고치면 내 이름으로 저장' : '열람만'); }
  }
  const b = sec(me.leader || psMoreOf(s).length ? '편집본' : me.inst + ' 단원 편집본', me.leader ? '모든 악기' : ''); const g = tipNode('div', 'ps-eds'); for (const x of E) g.append(psEdRow(s, x)); if (!E.length) g.append(tipNode('p', 'lib-hint', '아직 없어요. 악보를 열어 음을 고치고 [저장]을 누르면 여기에 생겨요.')); b.append(g);
  b.append(tipNode('p', 'lib-hint', me.leader ? '총보나 다른 악기는 저장을 허용받은 것이 아니면, 고친 것이 이 기기에만 남아요.' : psMoreOf(s).length ? '같은 악보를 볼 수 있는 단원과 파트장, 관리자가 봐요. 다른 사람 것을 고치면 내 이름으로 새로 저장돼요.' : `${me.inst} 단원과 파트장, 관리자가 봐요. 다른 사람 것을 고치면 내 이름으로 새로 저장돼요.`));
}
// ---- 초대 링크로 들어오기 ----
async function psJoin(P) {
  document.querySelectorAll('.ps-back').forEach(b => b.psClose());   // 463번: 이름 창에서 엔터로 링크를 넣으면 창이 그대로 초대 화면을 가렸음
  PS.join = { code: P.code, srv: P.srv, st: 'busy' }; const J = PS.join; if (state.score && !document.body.classList.contains('welcome')) setFiles(true); libTab('lib'); psTop();
  if (!ghOwn()) try { const m = await psJson('/me', {}, J); if (!m || !m.id || !PS_CLS.INSTS.includes(m.inst)) throw Object.assign(new Error('초대 링크를 확인하지 못했어요.'), { code: 'bad' }); J.me = { srv: J.srv, code: J.code, id: String(m.id), name: String(m.name || '단원'), inst: m.inst, leader: !!m.leader, sv: +m.v || 0 }; J.st = 'ok'; } catch (e) { J.st = e.code === 'invite' ? 'gone' : 'err'; J.msg = e.message; }
  else J.st = 'admin';
  if (PS.join === J) { if (J.st === 'ok' && PS.me && PS.me.id === J.me.id && PS.me.srv === J.me.srv) { psAccept(); return; } psTab('lib'); }   // 같은 사람의 (새) 링크면 바로
}
function psJoinEnd() { PS.join = null; if (/#join=/.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } document.body.classList.remove('ps-join'); }
function psAccept() {
  const J = PS.join; if (!J || !J.me) return; const other = !PS.me || PS.me.id !== J.me.id || PS.me.srv !== J.me.srv; PS.me = J.me; if (!psLs('me', PS.me)) { showMsg('이 기기에 초대를 기억하지 못했어요. 비공개(시크릿) 창이면 보통 창에서 열어 주세요.'); }
  if (other) { PS.list = []; PS.cur = null; psLs('list', null); psLs('who', null); psLs('seen', null); } PS.at = 0; PS.err = ''; PS.gone = false; PS.page = 'home'; psLs('tab', null); psJoinEnd(); if (other) { LIB.cur = null; LIB.song = null; } libLs('tab', null); psTurn(); psTop();
}
function psJoinRender(v) {
  const J = PS.join, me = J.me, b = tipNode('div', 'ps-joinb'); v.append(b);
  const end = () => { psJoinEnd(); libTab(''); if (libOn()) libLoad(false); else if (psOn()) psLoad(false); };
  if (J.st === 'busy') { b.append(tipNode('div', 'lib-msg busy', '초대 링크를 확인하는 중…')); return; }
  if (J.st === 'admin') { const c = psCard('key-round', '', '이 기기는 관리자로 쓰고 있어요', '관리자는 모든 악보를 볼 수 있어 초대 링크가 필요 없어요. 단원에게 어떻게 보이는지 보려면 이 링크를 시크릿(비공개) 창이나 다른 기기에서 열어 보세요.'); c.append(psBtn('btn primary', '', '관리자로 계속', end)); b.append(c); return; }
  if (J.st === 'gone') { const c = psCard('link', 'bad', '초대가 끝났거나 링크가 바뀌었어요', '이 링크로는 더 열 수 없어요. 계속 써야 하면 관리자에게 새 링크를 받아 주세요.' + (PS.me ? '' : ' 이 기기에 받아 둔 악보는 그대로 열려요.')); psPasteBox(c, '악보함 열기'); c.append(psBtn('btn ghost', '', PS.me ? `${PS.me.name}(으)로 계속` : '첫 화면으로', end)); b.append(c); return; }
  if (J.st === 'err') { const c = psCard('cloud-off', 'warn', '지금은 확인하지 못했어요', J.msg || ''); const a = tipNode('div', 'lib-act'); a.append(psBtn('btn primary', 'refresh-cw', '다시 해 보기', () => psJoin(J)), psBtn('btn', '', '첫 화면으로', end)); c.append(a); b.append(c); return; }
  if (PS.me && PS.me.id !== me.id) { const n = psPend(), c = psCard('users', '', '다른 사람의 링크예요', `이 링크는 ${me.name} 님(${me.inst})의 것이에요. 이 기기는 지금 ${PS.me.name} 님(${PS.me.inst})으로 쓰고 있어요.` + (n ? ` ${PS.me.name} 님의 아직 올리지 않은 편집본이 ${n}개 있어, 바꾸면 다시 ${PS.me.name} 님으로 들어올 때 올라가요.` : '')), a = tipNode('div', 'lib-act'); a.append(psBtn('btn primary', '', `${PS.me.name}(으)로 계속`, end), psBtn('btn', '', `${me.name}(으)로 바꾸기`, psAccept)); c.append(a); b.append(c); return; }
  const ic = tipNode('span', 'ps-ji'); ic.innerHTML = IC('link'); b.append(ic, tipNode('h2', '', `${me.name} 님, ${psBoxName(me)}에 초대받았어요`), tipNode('p', 'ps-jp', me.leader ? `늘봄 ${me.inst} 파트장이 쓰는 악보함이에요.` : `늘봄 ${me.inst} 단원이 함께 쓰는 악보함이에요.`));
  const ul = tipNode('ul', 'lib-box ps-jl'), li = (i, t) => { const e = tipNode('li', ''); e.innerHTML = IC(i); e.append(tipNode('span', '', t)); ul.append(e); };
  if (me.leader && me.sv >= 3) { li('check', '총보와 모든 파트보를 열고 고쳐 저장할 수 있어요'); li('check', '단원을 초대하고, 단원에게 보여 줄 곡을 고를 수 있어요'); li('lock', '서버 설정만 관리자가 해요'); } else if (me.leader) { li('check', '총보와 모든 파트보를 열 수 있어요'); li('check', `고친 ${me.inst} 악보를 내 이름을 붙여 저장할 수 있어요`); li('lock', '총보와 다른 악기는 악보함에 저장되지 않아요'); } else { li('check', `${me.inst} 파트보를 바로 열고 연주모드로 볼 수 있어요`); li('check', '고친 악보를 내 이름을 붙여 저장할 수 있어요'); li('lock', '다른 악기 파트보와 총보는 열리지 않아요'); }
  b.append(ul, psBtn('btn primary ps-go', 'folder-open', psBoxName(me) + ' 열기', psAccept), tipNode('p', 'lib-hint', `이 기기에 기억해 두어 다음부터는 바로 열려요. ${me.name} 님만 쓰는 링크이니 다른 사람에게 보내지 마세요.`));
}
// 들어온 단원·파트장에게 역할에 맞는 사용법(앱을 열 때마다 한 번, [다음부터 이 안내 보지 않기]를 체크하면 이 기기에서 그 역할은 그만). 이름 단추의 [사용법 보기]로 다시 볼 수 있음
function psGuide(force) {
  const me = PS.me; if (!me || PS.join) return; const r = psLead() ? 'lead' : me.leader ? 'leader' : 'member', G = psLsJ('guide') || {}; if (!force && (G[r] || PS.guided === r || PS.gone || PS.err || PS.opening || PS.pending || psCur() || !$(psLead() ? 'libView' : 'psView').getClientRects().length || document.querySelector('.ps-back'))) return;
  PS.guided = r; const { dlg, close } = psSheet(me.leader ? `${me.name} 님, 파트장 악보함 사용법` : `${me.name} 님, ${me.inst} 악보함 사용법`, '사용법'); dlg.classList.add('ps-gd'); const ul = tipNode('ul', 'ps-gu');
  const li = (i, h, x) => { const e = tipNode('li', ''), d = tipNode('div', ''); d.append(tipNode('b', '', h), tipNode('p', '', x)); e.append(psIco(i), d); ul.append(e); };
  if (psLead()) {
    li('play', '악보 열기', '보관함의 모든 곡이 보여요. 곡의 ▶를 누르면 총보가 열리고, 곡 이름을 누르면 파트보와 편집본을 골라 열 수 있어요.');
    li('pencil', '고치고 저장하기', '음을 고치고 [저장]을 눌러 이름을 정하면 편집본으로 저장돼요. 원본은 바뀌지 않아요. 음 고치기는 태블릿이나 컴퓨터에서 할 수 있어요.');
    li('users', '단원 초대하기', '[단원 공유] → [단원 명단]에서 이름과 악기를 적고 초대 링크를 만들어 카카오톡으로 보내요. 막거나 다른 악보를 허용하는 것도 여기서 해요.');
    li('list', '단원에게 보여 줄 곡', "[단원 공유] → [보여 줄 곡]에서 켠 곡만 단원에게 보여요.");
    li('key-round', '관리자와 다른 점', '서버 설정만 관리자가 해요. 나머지는 모두 같아요. 바꾼 것은 모두에게 적용되고, 저장 기록에 내 이름이 남아요.');
  } else {
  li('play', '악보 열기', me.leader ? `곡의 ▶를 누르면 ${me.inst} 파트보가 바로 열려요. 곡 이름을 누르면 총보와 모든 파트보, 편집본을 골라 열 수 있어요.` : '곡의 ▶를 누르면 내 파트보가 바로 열려요. 곡 이름을 누르면 원본과 편집본을 골라 열 수 있어요.');
  li('music', '연습하고 연주하기', '악보를 연 뒤 재생하면 악보대로 소리가 나요. [연주모드]에서는 악보가 화면에 꽉 차고 쪽이 넘어가요.');
  li('pencil', '고치면 내 이름으로 저장', `음을 고치고 [저장]을 누르면 '파일명_이름'으로 저장돼요. 원본과 다른 사람 것은 바뀌지 않아요. 음 고치기는 태블릿이나 컴퓨터에서 할 수 있어요.`);
  if (me.leader) li('users', '단원에게 다른 악보 허용하기', '곡 화면의 [단원에게 허용]에서 단원을 골라 그 곡의 총보나 다른 악기를 열어 줄 수 있어요.'); else li('users', '다른 악보가 필요하면', '관리자나 파트장이 허용해 주면 그 곡 안에 총보나 다른 악기가 함께 나와요.');
  li('cloud-off', '인터넷이 없어도', '한 번 연 악보는 그대로 열려요. 그때 저장한 것은 인터넷이 이어지면 저절로 올라가요.'); }
  const cl = tipNode('label', 'ps-gc'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'psGuideNo'; cb.checked = !!G[r]; cb.addEventListener('change', () => { const g = psLsJ('guide') || {}; if (cb.checked) g[r] = 1; else delete g[r]; psLs('guide', g); }); cl.append(cb, ' 다음부터 이 안내 보지 않기');
  const ok = psBtn('btn primary', '', '시작하기', close); ok.id = 'psGuideOk'; dlg.append(ul, psBtn('btn', 'book-open', '화면 그림으로 보기', () => { close(); sgOpen(); }), tipNode('p', 'ps-gn', '안내는 위의 내 이름을 누르고 [사용법 보기]에서 언제든 다시 볼 수 있어요.'), cl, ok); ok.focus();
}
function psWhoMenu() {
  const me = PS.me; if (!me) return; const { dlg, close } = psSheet(psWho(me)); dlg.append(tipNode('p', '', psLead() ? '서버 설정 말고는 관리자와 똑같이 쓸 수 있어요.' : me.leader ? '총보와 모든 파트보를 열 수 있어요. 저장은 내 악기와 허용받은 것만 돼요.' : `${me.inst} 파트보를 열고 저장할 수 있어요.` + (PS.list.some(s => psMoreOf(s).length) ? ' 허용받은 악보는 그 곡 안에 함께 나와요.' : '')));
  const P = tipNode('div', 'ps-wm'); dlg.append(P); P.append(psBtn('btn primary', 'folder-open', (psLead() ? '악보 보관함' : psBoxName()) + '으로', () => { close(); if (psLead()) libShow(''); else psShow(null); }), psBtn('btn', 'circle-help', '사용법 보기', () => { close(); psGuide(true); }), psBtn('btn', 'link', '다른 초대 링크 붙여 넣기', ev => { ev.currentTarget.remove(); psPasteBox(dlg, '바꾸기').focus(); }),
    psBtn('btn ghost', 'x', '이 기기에서 나가기', () => { const n = psPend(); if (!confirm(`이 기기에서 ${me.name} 님의 악보함을 닫을까요?\n다시 쓰려면 초대 링크를 다시 열어야 합니다.` + (n ? `\n아직 올리지 않은 편집본 ${n}개는 이 기기에 남아 있다가 다시 들어오면 올라갑니다.` : ''))) return; close(); const ld = psLead(); PS.me = null; PS.list = []; PS.cur = null; PS.at = 0; psLs('me', null); psLs('list', null); if (ld) { psTurn(); libLs('list', null); LIB.songs = []; PS.ros = null; } psWhoSync(); libChip(); libTopbar(); libTab(''); edBar(); showMsg('이 기기에서 나왔습니다.'); }));
}

// ---------- 특정 곡의 총보·다른 악기를 사람마다 허용(461번) ----------
// o: { song 정해진 곡 | person 정해진 사람 번호, songs: [{ folder, name, whats, off }], people: () => [{ id, name, inst, leader, more }], put(사람, 곡, 무엇, true|false|null) → Promise(됨) }
function psGrantSheet(o) {
  const fixP = o.person && o.people().find(p => p.id === o.person), { dlg, close } = psSheet('다른 악보 허용'); dlg.classList.add('ps-gr'); let pid = o.person || '', song = o.song || '', what = '', mode = 'edit', busy = false, msg = '';
  const S = f => o.songs.find(s => s.folder === f), who = p => `${p.name}(${p.inst}${p.leader ? ' 파트장' : ''})`, kind = e => e ? '열람과 편집' : '열람만';
  const run = async (p, s, w, e) => { if (busy) return; busy = true; msg = ''; draw(); try { const r = await o.put(p, s, w, e); msg = r === false ? '저장하지 못했습니다. 인터넷을 확인하고 다시 눌러 주세요.' : e === null ? `${p.name} 님의 허용을 거뒀습니다: ${s} ${w}.` : `${p.name} 님에게 허용했습니다: ${s} ${w}. 30초쯤 뒤부터 보입니다.`; } catch (x) { msg = x.message; } busy = false; if (dlg.isConnected) draw(); };
  const draw = () => {
    dlg.textContent = ''; dlg.append(tipNode('h2', '', '다른 악보 허용'), tipNode('p', '', fixP ? `${who(fixP)} 님이 자기 악기 말고 더 볼 수 있는 악보입니다.` : `'${song}'에서 자기 악기 말고 더 볼 수 있는 사람입니다.`));
    const P = o.people(), all = P.flatMap(p => p.more.map(g => ({ p, g }))).filter(x => o.person ? x.p.id === o.person : x.g.song === song), ul = tipNode('div', 'ps-gl'); ul.setAttribute('role', 'list');
    for (const { p, g } of all) { const r = tipNode('div', 'lib-er'), t = tipNode('span', 'lib-et'), off = !S(g.song) || S(g.song).off, b = psBtn('btn ghost ps-red', '', '거두기', () => run(p, g.song, g.what, null)); r.setAttribute('role', 'listitem'); b.disabled = busy; b.setAttribute('aria-label', `${p.name} ${g.song} ${g.what} 거두기`); t.append(tipNode('b', '', fixP ? `${g.song} · ${g.what}` : `${who(p)} · ${g.what}`), tipNode('small', '', [kind(g.edit), g.by ? '허용한 사람: ' + g.by : '', off ? '지금은 숨긴 곡이라 안 보임' : ''].filter(Boolean).join(' · '))); r.append(t, b); ul.append(r); }
    if (!all.length) ul.append(tipNode('p', 'lib-hint', '아직 허용한 것이 없습니다.')); dlg.append(ul);
    const f = tipNode('form', 'ps-gf'), pp = P.filter(p => p.id === pid)[0] || (fixP ? null : P[0]), ss = o.songs.filter(s => !s.off); if (!fixP && pp) pid = pp.id; if (!o.song && !(S(song) && !S(song).off)) song = ss.length ? ss[0].folder : '';
    const W = pp && S(song) ? S(song).whats.filter(w => w !== pp.inst) : []; if (!W.includes(what)) what = W[0] || '';
    f.append(tipNode('h3', '', '새로 허용하기'));
    if (!pp) f.append(tipNode('p', 'lib-hint', '명단에 단원이 없습니다.')); else if (!song) f.append(tipNode('p', 'lib-hint', "먼저 '보여 줄 곡'에서 곡을 켜 주세요."));
    else {
      if (!fixP) { const [w, e] = psSel('psGrWho', '단원', P.map(p => [p.id, who(p)]), pid); e.addEventListener('change', () => { pid = e.value; draw(); $('psGrWho').focus(); }); f.append(w); }
      if (!o.song) { const [w, e] = psSel('psGrSong', '곡', ss.map(s => [s.folder, s.name]), song); e.addEventListener('change', () => { song = e.value; draw(); $('psGrSong').focus(); }); f.append(w); }
      if (!W.length) f.append(tipNode('p', 'lib-hint', '이 곡에는 더 허용할 악보가 없습니다.'));
      else { const r = tipNode('div', 'ps-fr'), [w, e] = psSel('psGrWhat', '악보', W.map(x => [x, x]), what), [w2, e2] = psSel('psGrMode', '할 수 있는 것', pp.leader ? [['edit', '열람과 편집']] : [['edit', '열람과 편집'], ['view', '열람만']], pp.leader ? 'edit' : mode); e.addEventListener('change', () => { what = e.value; }); e2.addEventListener('change', () => { mode = e2.value; }); r.append(w, w2); const go = psBtn('btn primary', 'check', busy ? '저장하는 중…' : '허용하기'); go.type = 'submit'; go.disabled = busy; f.append(r, tipNode('p', 'lib-hint', '편집해도 원본은 그대로이고, 그 사람 이름을 붙인 편집본으로 저장됩니다.'), go); f.addEventListener('submit', ev => { ev.preventDefault(); run(pp, song, what, pp.leader || mode === 'edit'); }); }
    }
    dlg.append(f); const m = tipNode('p', 'ps-gm', msg); m.setAttribute('role', 'status'); dlg.append(m, psBtn('btn', '', '닫기', close));
  }; draw(); return draw;
}
const psWhats = F => [F.some(c => c.full) ? '총보' : ''].concat(PS_CLS.INSTS.filter(i => F.some(c => !c.full && c.insts.includes(i)))).filter(Boolean);
async function psGrantLeader(s) {   // 파트장: 서버에 부탁해 명단에 적음
  let P; try { P = (await psJson('/people')).people; } catch (e) { showMsg(e.message); return; }
  psGrantSheet({ song: s.folder, songs: PS.list.map(x => ({ folder: x.folder, name: x.folder, whats: psWhats(x.files) })), people: () => P, put: async (p, song, what, edit) => { P = (await psJson('/grant', { method: 'PUT', body: { id: p.id, song, what, edit } })).people; } });
}
function psMores(m) { return (Array.isArray(m.more) ? m.more : []).filter(g => g && g.song && g.what); }
function psGrantAdmin(o) {   // 관리자: 명단을 바로 고침
  const R = (PS.ros && PS.ros.songs) || {}, songs = LIB.songs.map(s => ({ folder: PS_CLS.nfc(s.folder), name: libTitle(s), whats: psWhats(psFiles(s).map(f => psInstsOf(s, f))), off: !(R[PS_CLS.nfc(s.folder)] || {}).show }));
  psGrantSheet({ ...o, songs, people: () => PS.ros.members.filter(m => !m.off).map(m => ({ id: m.id, name: m.name, inst: m.inst, leader: m.role === 'leader', more: psMores(m) })), put: (p, song, what, edit) => psRosEdit(J => { const x = J.members.find(y => y.id === p.id); if (!x) return; x.more = psMores(x).filter(g => !(PS_CLS.nfc(g.song) === song && g.what === what)); if (edit !== null) x.more.push({ song, what, edit, by: psLead() ? libDevice() : '관리자', at: new Date().toISOString() }); if (!x.more.length) delete x.more; }, `${p.name}(${p.inst})에게 '${song}' ${what} ${edit === null ? '허용 거둠' : edit ? '열람·편집 허용' : '열람 허용'}`, 0) });
}
// 서버에 붙여 넣은 코드가 예전 것인지(관리자 화면을 열 때 한 번 물음)
function psSrvCheck() { if (psLead()) return; const srv = PS.ros && PS.ros.server; if (!srv || PS.srvAsk === srv) return; PS.srvAsk = srv; PS.srvV = 0; psApi('/', {}, { srv, code: '' }).then(r => r.json()).then(j => { if (j && j.app === 'scoreworks') { PS.srvV = +j.v || 1; if (PS.srvV < PS_SERVER_V) psAdminRender(true); } }).catch(() => { PS.srvAsk = ''; }); }
const psSrvOld = () => PS.srvV > 0 && PS.srvV < PS_SERVER_V;

// ---------- 관리자: 단원 공유(서버 연결 · 보여 줄 곡 · 단원 명단 · 단원 편집본) ----------
const PS_GH_TOKEN = (nm, ds) => { const [own, name] = libRepo().split('/'); return 'https://github.com/settings/personal-access-tokens/new?name=' + encodeURIComponent(nm || 'ScoreWorks server') + '&description=' + encodeURIComponent(ds || `${name} 하나만 — Cloudflare 서버용`) + '&expires_in=none&contents=write&target_name=' + encodeURIComponent(own); };
function psCodes() { return psLsJ('codes') || {}; }
function psCode() { const u = new Uint8Array(18); crypto.getRandomValues(u); return btoa(String.fromCharCode.apply(null, u)).replace(/\+/g, '-').replace(/\//g, '_'); }   // 144비트
async function psSha(s) { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); return [...d].map(b => b.toString(16).padStart(2, '0')).join(''); }
function psLinkUrl(code) { return 'https://commst.github.io/scoreworks/#join=' + code + '.' + String((PS.ros && PS.ros.server) || '').replace(/^https:\/\//, ''); }
function psNewRos() { return { format: 'scoreworks-members', v: 1, server: '', members: [], songs: {} }; }
async function psRosTake(tree) { await psRosRead(tree); psRosKeep(); }   // libLoad가 파일 목록을 받은 뒤
// 465번: 확인된 서버 주소는 이 기기에도 적어 둠(hapju-ps-srv) — 보관함에 저장하지 못했어도 새로 고친 뒤 다시 묻지 않고, 목록을 받을 때마다 다시 저장해 봄
// 466번: 저장하지 못한 명단·보여 줄 곡도 이 기기에 적어 두고(hapju-ps-draft = { repo, base 고치기 전 보관함 것, ros 고친 것 }) 새로 고치면 되살려 다시 저장
function psDraftPut() { if (PS.rosQ.length) psLs('draft', { repo: libRepo(), base: PS.rosBase || null, ros: PS.ros }); else psLs('draft', null); }
function psRosMerge(J, b, l) {   // 이 기기에서 바뀐 것만(사람·곡마다) 지금 보관함 것에 입힘 — 그사이 다른 관리자가 고친 것은 그대로
  b = b || psNewRos(); const js = x => JSON.stringify(x), by = L => new Map((L || []).map(m => [m.id, m])), B = by(b.members), L = by(l.members);
  for (const [id, m] of L) if (js(m) !== js(B.get(id))) { const i = J.members.findIndex(x => x.id === id); if (i >= 0) J.members[i] = JSON.parse(js(m)); else if (!B.has(id)) J.members.push(JSON.parse(js(m))); }
  J.members = J.members.filter(m => !B.has(m.id) || L.has(m.id));
  const S = b.songs || {}; for (const [k, v] of Object.entries(l.songs || {})) if (js(v) !== js(S[k])) J.songs[k] = JSON.parse(js(v)); if (l.server && l.server !== b.server) J.server = l.server;
}
function psRosKeep() {
  const srv = psLs('srv'); if (PS.rosBusy || PS.rosBad || PS.rosNet) return;
  const D = PS.rosQ.length ? null : psLsJ('draft'); if (D && D.repo === libRepo() && D.ros && Array.isArray(D.ros.members)) { psRosEdit(J => psRosMerge(J, D.base, D.ros), '단원 명단·보여 줄 곡 이어서 저장', 0); return; }
  if (PS.ros && PS.ros.server && !PS.rosQ.length) { psLs('srv', null); return; }
  if (PS.rosQ.length) { clearTimeout(PS.rosT); PS.rosT = setTimeout(psRosFlush, 0); } else if (srv) psRosEdit(J => { if (!J.server) J.server = srv; }, '단원 공유 서버 연결', 0);
}
async function psRosRead(tree) {
  const t = (tree || []).find(t => t.type === 'blob' && PS_CLS.nfc(t.path) === PS_ROSTER); PS.rosBad = PS.rosNet = false; if (!t) { if (!PS.rosQ.length && !PS.rosBusy) PS.ros = PS.rosBase = null; return; }
  try { const J = await libJson(t.sha); if (!J || J.format !== 'scoreworks-members' || !Array.isArray(J.members)) throw Object.assign(new Error(), { ros: 1 }); if (!J.songs || typeof J.songs !== 'object') J.songs = {}; if (!PS.rosQ.length && !PS.rosBusy) { PS.ros = J; PS.rosBase = JSON.parse(JSON.stringify(J)); } } catch (e) { if (PS.ros) return; if (e && (e.bad || !e.code && e.ros)) PS.rosBad = true; else PS.rosNet = true; }   // 463번: 인터넷이 끊겨 못 받은 것을 '파일이 깨졌다'고 하지 않게
}
// 명단 고치기: 화면에 먼저 보이고, 잠깐 모았다가 커밋 하나로(다른 기기가 먼저 고쳤으면 그 위에 다시)
function psRosEdit(fn, msg, wait) { if (!PS.ros) PS.ros = psNewRos(); fn(PS.ros); PS.rosQ.push({ fn, msg }); psDraftPut(); PS.rosMsg = ''; clearTimeout(PS.rosT); const p = new Promise(res => { (PS.rosW || (PS.rosW = [])).push(res); }); PS.rosT = setTimeout(psRosFlush, wait === undefined ? 1200 : wait); psAdminRender(); return p; }
async function psRosFlush() {
  if (PS.rosBusy || !PS.rosQ.length) return; PS.rosBusy = true; const Q = PS.rosQ.splice(0), W = PS.rosW || []; PS.rosW = []; let ok = false; psRosState();
  try {
    for (let n = 0; ; n++) {
      const head = await libHead(), g = await libGetJson(PS_ROSTER, head.commit); let J = g && g.J; if (g && (!J || J.format !== 'scoreworks-members' || !Array.isArray(J.members))) throw new Error(`보관함의 ${PS_ROSTER} 파일을 읽지 못해 고치지 않았습니다. GitHub의 History에서 이전 것으로 되돌려 주세요.`);
      J = J || psNewRos(); if (!J.songs) J.songs = {}; for (const q of Q) q.fn(J);
      const nc = await libCommit(head, [[PS_ROSTER, JSON.stringify(J, null, 1)]], [...new Set(Q.map(q => q.msg))].slice(0, 4).join(' · ') + ' · ' + libDevice()); if (nc === 'retry') { if (n < 4) continue; throw new Error('그사이 보관함이 계속 바뀌어 저장하지 못했습니다.'); }
      PS.rosBase = JSON.parse(JSON.stringify(J)); for (const q of PS.rosQ) q.fn(J); PS.ros = J; psDraftPut(); break;
    }
    ok = PS.rosDid = true; PS.rosMsg = ''; psLs('srv', null); LIB.noWrite = ''; LIB.canWrite = true;
  } catch (e) { PS.rosQ = Q.concat(PS.rosQ); PS.rosMsg = (e && e.code !== 0 && e.message && !/fetch|network|load failed/i.test(e.message) ? e.message : '인터넷에 연결하지 못했습니다.') + ' 이 화면의 바뀐 것은 아직 단원에게 닿지 않았습니다.'; }
  finally { PS.rosBusy = false; } for (const r of W) r(ok); if (ok && PS.rosQ.length) { clearTimeout(PS.rosT); PS.rosT = setTimeout(psRosFlush, 300); } psAdminRender();
}
function psRosState() { const e = document.querySelector('#psAdmin .ps-rs'); if (!e) return; e.textContent = ''; e.className = 'ps-rs' + (PS.rosMsg ? ' err' : ''); if (PS.rosMsg) { if (document.querySelector('#psAdmin .ps-nosave')) { e.className = 'ps-rs'; return; } e.append(PS.rosMsg + ' ', psBtn('btn', '', '다시 저장', psRosFlush)); } else if (PS.rosBusy || PS.rosQ.length) e.append('저장하는 중…'); else if (PS.rosDid) e.append('저장됨'); }
function psAdminShow(page) {
  PS.ap = page || ''; const on = !!PS.ap; $('psAdmin').hidden = !on; if (on) { psSrvCheck(); LIB.song = null; $('libHome').hidden = true; $('libSong').hidden = true; PS.link = null; PS.form = null; PS.openFiles = ''; psAdminRender(); psTop(); }
}
// 467번: 이름을 적는 중이면 '새로 초대하기' 칸은 그대로 두고 둘레만 새로 그림 — 전에는 저장이 끝날 때마다 통째로 다시 그려, 적던 글자와 포커스가 사라졌음
function psAdminRender(soft) {
  const v = $('psAdmin'); if (!v || v.hidden) return; const was = document.activeElement, A = !PS.reform && PS.ap === 'people' && v.querySelector('.ps-inv');
  if (A && A.contains(was) && A.psFor === (PS.form || '')) {
    const n = tipNode('div', ''); psAdminDraw(n); const two = A.parentElement, t2 = n.querySelector('.ps-two');
    if (t2) { while (A.nextSibling) A.nextSibling.remove(); while (t2.children[1]) two.append(t2.children[1]); for (const e of [...v.children]) if (e !== two) e.remove(); let after = false; for (const e of [...n.children]) { if (e === t2) { after = true; continue; } if (after) v.append(e); else v.insertBefore(e, two); } psRosState(); return; }
  }
  const again = PS.reform; PS.reform = false; if (soft && v.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) { psRosState(); return; }
  const id = v.contains(was) && /INPUT|SELECT/.test(was.tagName) ? was.id : ''; psAdminDraw(v); psRosState(); const f = again ? $('psInvName') : id && $(id); if (f) f.focus({ preventScroll: true });
}
function psAdminDraw(v) {
  const T = { songs: '단원에게 보여 줄 곡', people: '단원 명단', server: '서버 연결하기' }[PS.ap]; v.textContent = ''; const nav = tipNode('nav', 'lib-crumb'); nav.append(psBtn('lib-back', 'chevron-left', '악보 보관함', () => { psAdminShow(''); libShowSong(null); libRender(); }), tipNode('span', 'lib-sep', '/'), tipNode('b', '', T)); const rt = tipNode('span', 'ps-nr'); nav.append(rt); v.append(nav);
  const srv = PS.ros && PS.ros.server; if (PS.ap === 'people' && srv) rt.append(psChipEl('check', '서버 연결됨', 'ps-new'));
  for (const [p, t, i] of [['songs', '보여 줄 곡', 'eye'], ['people', '단원 명단', 'users'], ['server', '서버 설정', 'key-round']]) if (p !== PS.ap && (srv || p !== 'server') && !(p === 'server' && psLead())) rt.append(psBtn('btn', i === 'eye' ? 'list' : i, t, () => psAdminShow(p)));
  if (PS.rosBad) { v.append(tipNode('div', 'lib-msg err', `보관함의 ${PS_ROSTER} 파일을 읽지 못했습니다. GitHub에서 이 파일의 History를 열어 이전 것으로 되돌려 주세요.`)); return; }
  if (PS.rosNet && !PS.ros) { const m = tipNode('div', 'lib-msg err', '단원 명단을 받지 못했습니다. 인터넷을 확인해 주세요. '); m.append(psBtn('btn', 'refresh-cw', '다시 받기', () => libLoad(true).then(() => psAdminRender()))); v.append(m); return; }
  if (psSrvOld()) { const m = psCard('triangle-alert', 'warn', '서버 코드를 새 것으로 바꿔 주세요', "Cloudflare의 서버가 예전 코드라 새 기능이 아직 되지 않습니다(파트장이 관리자처럼 모든 악보를 열고 저장하기, 파일 이름 맨 뒤의 악기로 나누기). 새 코드를 복사해 Cloudflare의 Edit code에 모두 지우고 붙여 넣은 뒤 Deploy를 누르면 됩니다. 토큰과 초대 링크는 그대로 쓸 수 있습니다."), b = tipNode('div', 'lib-act'); b.append(psCodeBtn(), psBtn('btn', 'refresh-cw', '바꿨어요', () => { PS.srvAsk = ''; PS.srvV = 0; psSrvCheck(); psAdminRender(); })); m.append(b); v.append(m); }
  if (PS.rosMsg) {   // 465번: 아래 작은 글씨로만 알리던 것을 맨 위 카드로
    const no = !psLead() && LIB.noWrite && LIB.noWrite === ghToken(), m = psCard('triangle-alert', 'warn', '보관함에 저장하지 못했습니다', no ? `이 앱에 넣은 토큰(…${ghToken().slice(-4)})으로 저장하려 했는데 GitHub이 거절했습니다. 읽기만 되는 토큰이거나, 권한을 고친 토큰과 다른 토큰입니다(Cloudflare 서버에 넣은 토큰과는 별개). 새 토큰을 만들어 바꾸는 것이 가장 빠릅니다: 저장소는 ${GH_REPO.split('/')[1]}와 ${libRepo().split('/')[1]} 둘을 고르고, Contents는 Read and write로 합니다. 적은 것은 이 기기에 남아 있어, 바꾸면 저절로 저장됩니다. (${LIB.noWhy || ''})` : PS.rosMsg), b = tipNode('div', 'lib-act'), a = tipNode('a', 'btn'); m.classList.add('ps-nosave');
    a.href = PS_GH_TOKEN('ScoreWorks app', '앱에 넣는 토큰 — 저장소 둘'); a.target = '_blank'; a.rel = 'noopener'; a.innerHTML = IC('external-link'); a.append(' 새 토큰 만들기'); if (no) b.append(a, psBtn('btn', 'key-round', '토큰 바꾸기', () => { psAdminShow(''); libShowSong(null); libRender(); $('libTokChange').click(); $('libTok').scrollIntoView({ block: 'center' }); })); b.append(psBtn('btn primary', 'refresh-cw', '다시 저장', psRosFlush)); m.append(b); v.append(m);
  }
  const st = tipNode('p', 'ps-rs', ''); st.setAttribute('role', 'status'); ({ songs: psASongs, people: psAPeople, server: psAServer })[PS.ap](v); if (PS.ap !== 'server') v.append(st);
}
const psSet = (J, f) => (Object.prototype.hasOwnProperty.call(J.songs, f) && J.songs[f]) || (J.songs[f] = { show: false });
function psInstsOf(s, f) {   // 이 파일이 어느 악기 단원에게 보이는지 — 서버와 같은 규칙(build.py가 server/worker.js에서 그대로 가져옴)
  const S = (PS.ros && PS.ros.songs[PS_CLS.nfc(s.folder)]) || {}, ov = S.inst && S.inst[PS_CLS.nfc(f.name)]; if (ov) { const a = [].concat(ov); return { full: a.includes('총보'), insts: a.filter(x => PS_CLS.INSTS.includes(x)), ov: true }; } return PS_CLS.classify(f.name, s.folder);
}
function psGuess(s, f) {   // '월광 - 가I.pdf' → 가야금으로 보임(묻기만 함)
  const t = PS_CLS.stemOf(f.name).replace(s.folder, ' '), m = /(?:^|[\s_\-–(])(해|대|소|피|태|가|거|아|타|양|생)(?=[IⅠ-Ⅻ\d\s._)-]|$)/.exec(t); return m ? { 해: '해금', 대: '대금', 소: '소금', 피: '피리', 태: '태평소', 가: '가야금', 거: '거문고', 아: '아쟁', 타: '타악', 양: '양금', 생: '생황' }[m[1]] : '';
}
const psFiles = s => [s.full].concat(s.parts).filter(Boolean);
function psPick(s, f, label) {
  const se = document.createElement('select'), c = psInstsOf(s, f), cur = c.full ? '총보' : c.insts.length > 1 ? '*' : c.insts[0] || ''; se.setAttribute('aria-label', label || f.name + '의 악기');
  const op = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; se.append(o); }; if (!cur) op('', '악기 고르기'); if (cur === '*') op('*', c.insts.join('·') + ' 함께'); for (const i of PS_CLS.INSTS) op(i, i); op('총보', '총보(파트장만)'); se.value = cur;
  se.addEventListener('change', () => { if (se.value && se.value !== '*') psInstSet(s, f, se.value); }); return se;
}
function psInstSet(s, f, inst) { const F = PS_CLS.nfc(s.folder), N = PS_CLS.nfc(f.name); psRosEdit(J => { const o = psSet(J, F); (o.inst || (o.inst = {}))[N] = inst; }, `'${f.name}'은(는) ${inst}`); }
function psASongs(v) {
  v.append(tipNode('p', 'ps-lead', '켠 곡만 단원에게 보입니다. 파트장은 켜지 않은 곡까지 모두 봅니다. 보관함에 파트보를 새로 올리면 따로 보내지 않아도 바로 새 악보로 열립니다. 파일 이름을 \'곡이름_악기\'나 \'곡이름 - 악기\'로 하면 그 악기 단원에게 보입니다.')); const cc = libConcertSongs(), R = (PS.ros && PS.ros.songs) || {}, L = cc.concat(LIB.songs.filter(s => !cc.includes(s))), show = s => !!(R[PS_CLS.nfc(s.folder)] || {}).show;
  if (!(PS.ros && PS.ros.server)) { const m = tipNode('div', 'lib-msg'); m.append('아직 서버를 연결하지 않아 단원에게는 보이지 않습니다. ', psBtn('btn', '', '서버 연결하기', () => psAdminShow('server'))); v.append(m); }
  const box = tipNode('div', 'ps-tbl'), un = []; box.setAttribute('role', 'list'); const hd = tipNode('div', 'ps-tr ps-th'); for (const t of ['곡', '파트보', '확인할 것', '단원에게']) hd.append(tipNode('span', '', t)); hd.setAttribute('aria-hidden', 'true'); box.append(hd);
  for (const s of L) {
    const on = show(s), F = psFiles(s), cs = F.map(f => [f, psInstsOf(s, f)]), ins = new Set(cs.flatMap(([, c]) => c.insts)), bad = cs.filter(([, c]) => !c.full && !c.insts.length).map(([f]) => f), r = tipNode('div', 'ps-tr'), a = tipNode('span', 'ps-td1'), i = cc.indexOf(s); r.setAttribute('role', 'listitem');
    a.append(tipNode('b', '', libTitle(s))); if (i >= 0) a.append(tipNode('small', '', `연주회 ${i + 1}번째`)); const o = PS.openFiles === s.folder, k = psBtn('ps-fl', o ? 'chevron-up' : 'chevron-down', `${ins.size}개 악기`, () => { PS.openFiles = o ? '' : s.folder; psAdminRender(); }); k.setAttribute('aria-expanded', String(o)); k.title = '파일마다 어느 악기인지 보기·바꾸기';
    const w = tipNode('span', ''); if (bad.length) { w.append(psChipEl('', '악기 확인 ' + bad.length, 'ps-bad')); if (on) un.push([s, bad]); }
    const sw = tipNode('button', 'ps-sw' + (on ? ' on' : '')); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', String(on)); sw.setAttribute('aria-label', libTitle(s) + ' 단원에게 보이기'); sw.append(tipNode('i', ''), tipNode('span', '', on ? '보임' : '숨김')); sw.addEventListener('click', () => { const n = PS_CLS.nfc(s.folder); psRosEdit(J => { psSet(J, n).show = !on; }, `'${libTitle(s)}' ${on ? '숨김' : '보임'}`); });
    r.append(a, k, w, sw); box.append(r);
    if (o) { const d = tipNode('div', 'ps-fs'); for (const [f] of cs) { const e = tipNode('label', ''); e.append(tipNode('span', '', f.name), psPick(s, f)); d.append(e); } box.append(d); }
  }
  if (!L.length) box.append(tipNode('p', 'lib-hint', '보관함에 곡이 없습니다.')); v.append(box);
  for (const [s, bad] of un) {
    const c = psCard('triangle-alert', 'bad', `${libTitle(s)} · 어느 악기인지 모르는 파일이 ${bad.length}개 있어요`, '고르기 전에는 관리자와 파트장에게만 보입니다.');
    for (const f of bad) { const g = psGuess(s, f), r = tipNode('div', 'ps-un'); r.append(tipNode('span', '', `'${f.name}'` + (g ? `은(는) ${g}으로 보입니다.` : ''))); if (g) r.append(psBtn('btn', '', g + '이 맞음', () => psInstSet(s, f, g))); r.append(psPick(s, f, '다른 악기 고르기')); c.append(r); } v.append(c);
  }
}
function psSel(id, label, list, val) { const w = tipNode('div', 'ps-f'), l = tipNode('label', 'ps-l', label), s = document.createElement('select'); s.id = id; l.htmlFor = id; for (const [k, t] of list) { const o = document.createElement('option'); o.value = k; o.textContent = t; s.append(o); } s.value = val; w.append(l, s); return [w, s]; }
async function psInvite(m) {   // 초대 코드(새로): 표(h)만 명단에, 코드는 이 기기에만
  const code = psCode(), h = await psSha(code), C = psCodes(); C[m.id] = code; psLs('codes', C); PS.link = { id: m.id }; PS.form = null; await psRosEdit(J => { const i = J.members.findIndex(x => x.id === m.id), o = { ...(i >= 0 ? J.members[i] : {}), ...m, h }; delete o.off; if (i >= 0) J.members[i] = o; else J.members.push(o); }, `${m.name}(${m.inst}) 초대 링크`, 0);
}
function psAPeople(v) {
  if (!(PS.ros && PS.ros.server)) { const m = tipNode('div', 'lib-msg'); m.append('먼저 서버를 연결해야 초대 링크를 만들 수 있습니다. ', psBtn('btn primary', '', '서버 연결하기', () => psAdminShow('server'))); v.append(m); return; }
  const M = PS.ros.members, ed = PS.form && M.find(x => x.id === PS.form), two = tipNode('div', 'ps-two'), A = Object.assign(tipNode('form', 'lib-box ps-inv'), { psFor: PS.form || '' }), nf = tipNode('div', 'ps-f'), nl = tipNode('label', 'ps-l', '이름'), ni = document.createElement('input'); nl.htmlFor = 'psInvName'; ni.id = 'psInvName'; ni.maxLength = 20; ni.autocomplete = 'off'; ni.value = ed ? ed.name : ''; nf.append(nl, ni);
  const [iw, is] = psSel('psInvInst', '악기', PS_CLS.INSTS.map(x => [x, x]), ed ? ed.inst : PS.lastInst || '해금'), [rw, rs] = psSel('psInvRole', '역할', [['member', '단원'], ['leader', '파트장']], ed ? ed.role || 'member' : 'member'), self = psLead() && ed && ed.id === PS.me.id, er = tipNode('p', 'lib-tok-m', ''), fr = tipNode('div', 'ps-fr'); fr.append(iw, rw); if (self) rs.disabled = true; er.setAttribute('role', 'alert');
  const go = psBtn('btn primary', ed ? 'check' : 'link', ed ? '바꾸기' : '초대 링크 만들기'); go.type = 'submit'; A.append(tipNode('h3', '', ed ? `${ed.name} 님 바꾸기` : '새로 초대하기'), nf, fr, tipNode('p', 'lib-hint', '단원은 자기 악기 파트보만 열고 저장합니다. 파트장은 서버 설정 말고는 관리자와 똑같이 모든 악보를 열고 저장하며, 단원을 초대할 수 있습니다. 특정 곡의 다른 악보는 명단의 [다른 악보]에서 더 허용할 수 있습니다.'), er, go); if (ed) { A.append(tipNode('p', 'lib-hint', '링크는 그대로 쓸 수 있고, 30초쯤 뒤부터 바뀐 대로 보입니다.'), psBtn('btn ghost', '', '취소', () => { PS.form = null; psAdminRender(); })); }
  A.addEventListener('submit', ev => { ev.preventDefault(); const name = PS_CLS.cleanName(ni.value), inst = is.value, role = rs.value; if (!name) { er.textContent = '이름을 적어 주세요.'; ni.focus(); return; } if (PS.ros.members.some(x => x.id !== (ed && ed.id) && x.name === name && x.inst === inst)) { er.textContent = `${inst}에 같은 이름이 있습니다. 구별되게 적어 주세요(예: ${name}2).`; ni.focus(); return; } PS.lastInst = inst;
    if (ed) { const id = ed.id; PS.form = null; try { document.activeElement.blur(); } catch (e) {} psRosEdit(J => { const o = J.members.find(x => x.id === id); if (o) Object.assign(o, { name, inst, role }); }, `${name} 바꿈`, 0); } else { const r = new Uint8Array(6); crypto.getRandomValues(r); PS.reform = true; psInvite({ id: 'm' + [...r].map(b => b.toString(36)).join('').slice(0, 8), name, inst, role }); } });
  two.append(A); const LN = PS.link && M.find(x => x.id === PS.link.id), code = LN && psCodes()[LN.id];
  if (LN && code) {
    const B = tipNode('section', 'lib-box ps-lk'), url = psLinkUrl(code), q = tipNode('div', 'ps-qr'), t = tipNode('div', 'ps-lt'), ld = LN.role === 'leader'; q.innerHTML = psQrSvg(url); q.setAttribute('role', 'img'); q.setAttribute('aria-label', '초대 링크 QR'); const cp = psBtn('btn primary', 'copy', '링크 복사', async () => { let ok = false; try { await navigator.clipboard.writeText(url); ok = true; } catch (e) { inp.select(); try { ok = document.execCommand('copy'); } catch (x) {} } cp.innerHTML = IC(ok ? 'check' : 'copy'); cp.append(ok ? ' 복사했어요' : ' 아래 링크를 길게 눌러 복사하세요'); }), inp = document.createElement('input'); inp.readOnly = true; inp.value = url; inp.className = 'ps-url'; inp.setAttribute('aria-label', '초대 링크'); inp.addEventListener('focus', () => inp.select());
    t.append(tipNode('b', '', ld ? '이 링크로는 모든 악보를 열고 고치며 단원도 초대할 수 있습니다.' : `이 링크로는 ${LN.inst} 파트보만 열립니다.`), tipNode('p', PS.rosMsg ? 'lib-tok-m' : '', PS.rosMsg ? '아직 보관함에 저장되지 않아 이 링크는 열리지 않습니다. 위의 안내대로 저장한 뒤 보내 주세요.' : `${LN.name} 님에게 카카오톡으로 보내거나, 만났을 때 QR을 찍게 하세요.`), cp, psBtn('btn', 'qr-code', 'QR 크게 보기', () => { const { dlg, close } = psSheet(`${LN.name} 님(${LN.inst})`, 'QR 크게 보기'); dlg.classList.add('ps-qrb'); const b = tipNode('div', 'ps-qr'); b.innerHTML = psQrSvg(url); dlg.append(b, psBtn('btn', '', '닫기', close)); }), inp);
    const g = tipNode('div', 'ps-lg'); g.append(q, t); B.append(tipNode('h3', '', `${LN.name} 님(${LN.inst})의 초대 링크`), g); two.append(B);
  } else two.append(Object.assign(psCard('link', '', '초대 링크', '이름과 악기를 적고 [초대 링크 만들기]를 누르면 여기에 링크와 QR이 나옵니다. 링크는 사람마다 하나씩이라, 한 사람만 막거나 바꿀 수 있어요.'), {}));
  v.append(two); const box = tipNode('div', 'ps-tbl ps-ppl'), hd = tipNode('div', 'ps-tr ps-th'); const SO = psLsJ('sort') || { k: 'inst', d: 1 }; for (const [k, t] of [['name', '이름'], ['inst', '악기'], ['role', '역할']]) { const on = SO.k === k, x = tipNode('button', 'ps-so' + (on ? ' on' : '')); x.type = 'button'; x.append(t); if (on) x.insertAdjacentHTML('beforeend', IC(SO.d > 0 ? 'chevron-up' : 'chevron-down')); x.setAttribute('aria-label', `${t}별 정렬` + (on ? SO.d > 0 ? ' (지금: 차례로)' : ' (지금: 거꾸로)' : '')); x.dataset.k = k; x.addEventListener('click', () => { psLs('sort', { k, d: on ? -SO.d : 1 }); psAdminRender(); const y = document.querySelector(`.ps-so[data-k=${k}]`); if (y) y.focus(); }); hd.append(x); } hd.append(tipNode('span', '', '')); box.append(hd); box.setAttribute('role', 'list');
  const C = psCodes(), ord = x => PS_CLS.INSTS.indexOf(x.inst), rk = x => x.off ? 2 : x.role === 'leader' ? 0 : 1, by = { name: (a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }), inst: (a, b) => ord(a) - ord(b), role: (a, b) => rk(a) - rk(b) }, cmp = (a, b) => SO.d * (by[SO.k] || by.inst)(a, b) || by.inst(a, b) || by.role(a, b) || by.name(a, b);
  for (const m of M.slice().sort(cmp)) {
    const r = tipNode('div', 'ps-tr' + (m.off ? ' off' : '')), act = tipNode('span', 'ps-act'), ro = tipNode('span', ''), who = `${m.name} 님(${m.inst})`; r.setAttribute('role', 'listitem'); ro.append(m.off ? psChipEl('', '막음', 'ps-bad') : psChipEl('', m.role === 'leader' ? '파트장' : '단원', m.role === 'leader' ? 'ps-new' : 'ps-mem'));
    const b = (t, fn, cls) => { const x = psBtn('btn' + (cls ? ' ' + cls : ''), '', t, fn); x.setAttribute('aria-label', `${m.name} ${t}`); act.append(x); };
    const del = () => b('삭제', () => {   // 470번: 막지 않고도 바로 명단에서 지움
      if (!confirm(`${who}을(를) 명단에서 삭제할까요?\n이름과 초대 링크, 허용한 악보가 지워지고 되돌릴 수 없습니다. 30초쯤 뒤부터 그 링크로 들어올 수 없습니다.\n저장한 편집본은 보관함에 그대로 남습니다.\n(잠시만 막으려면 [막기]를 쓰세요)`)) return;
      if (PS.form === m.id) PS.form = null; if (PS.link && PS.link.id === m.id) PS.link = null; const C2 = psCodes(); delete C2[m.id]; psLs('codes', C2); psRosEdit(J => { J.members = J.members.filter(x => x.id !== m.id); }, `${m.name}(${m.inst}) 명단에서 삭제`, 0);
    }, 'ghost ps-red');
    if (m.off) { b('다시 열기', () => psRosEdit(J => { const o = J.members.find(x => x.id === m.id); if (o) delete o.off; }, `${m.name} 다시 열기`, 0)); del(); }
    else { if (C[m.id]) b('링크 보기', () => { PS.link = { id: m.id }; psAdminRender(); psTop(); }); b('다른 악보', () => psGrantAdmin({ person: m.id })); b('바꾸기', () => { PS.form = m.id; psAdminRender(); psTop(); $('psInvName').focus(); }); if (!(psLead() && m.id === PS.me.id)) { b('새 링크', () => { if (confirm(`${who}의 링크를 새로 만들까요?\n앞서 보낸 링크는 더 열리지 않아, 새 링크를 다시 보내야 합니다.`)) { psInvite({ id: m.id, name: m.name, inst: m.inst, role: m.role }); psTop(); } }); b('막기', () => { if (confirm(`${who}을(를) 막을까요?\n30초쯤 뒤부터 이 링크로 열거나 저장할 수 없습니다. 이미 받아 둔 악보는 그 기기에 남습니다.`)) psRosEdit(J => { const o = J.members.find(x => x.id === m.id); if (o) o.off = true; }, `${m.name} 막음`, 0); }, 'ghost ps-red'); del(); } }
    const nm = tipNode('span', 'ps-td1'), mo = psMores(m); nm.append(tipNode('b', '', m.name)); if (mo.length && !m.off) nm.append(tipNode('small', '', '+ ' + mo.slice(0, 3).map(g => `${g.song} ${g.what}${g.edit ? '' : '(열람만)'}`).join(', ') + (mo.length > 3 ? ` 외 ${mo.length - 3}개` : ''))); r.append(nm, tipNode('span', '', m.inst), ro, act); box.append(r);
  }
  if (!M.length) box.append(tipNode('p', 'lib-hint', '아직 초대한 사람이 없습니다.')); v.append(box);
}
function psCodeBtn() {
  const a = (href, ic, x) => { const e = tipNode('a', 'btn'); e.href = href; e.target = '_blank'; e.rel = 'noopener'; e.innerHTML = IC(ic); e.append(' ' + x); return e; };
  const cp = psBtn('btn', 'copy', '서버 코드 복사', async () => { try { const r = await fetch(new URL('server/worker.js', /^https?:/.test(location.href) ? location.href : 'https://commst.github.io/scoreworks/'), { cache: 'no-store' }); if (!r.ok) throw new Error(); const t = await r.text(); await navigator.clipboard.writeText(t); cp.innerHTML = IC('check'); cp.append(' 복사했어요'); } catch (e) { const A = a('https://commst.github.io/scoreworks/server/worker.js', 'external-link', '코드 열기'); cp.replaceWith(A); showMsg('코드를 바로 복사하지 못했습니다. [코드 열기]에서 모두 골라 복사해 주세요.'); } }); return cp;
}
function psAServer(v) {
  const w = tipNode('section', 'lib-box ps-srv'), srv = PS.ros && PS.ros.server; w.append(tipNode('h3', 'ps-h2', srv ? (PS.rosMsg ? '서버 주소는 확인했습니다(보관함에 아직 저장 안 됨)' : '서버가 연결되어 있습니다') : '처음 한 번만 하면 됩니다'), tipNode('p', 'lib-hint', '관리자 한 사람만 합니다. 단원과 파트장은 가입할 것이 없습니다.')); const ol = tipNode('ol', 'ps-steps');
  const step = (h, ps, act) => { const li = tipNode('li', ''), t = tipNode('div', 'ps-sd'); t.append(tipNode('b', '', h)); for (const p of ps) { const e = tipNode('p', ''); e.innerHTML = p; t.append(e); } li.append(t); if (act) li.append(act); ol.append(li); return t; }, a = (href, ic, t) => { const e = tipNode('a', 'btn'); e.href = href; e.target = '_blank'; e.rel = 'noopener'; if (ic) e.innerHTML = IC(ic); e.append((ic ? ' ' : '') + t); return e; };
  step('Cloudflare에 가입하기', ['이메일로 가입하고 무료 요금제를 고릅니다. 이미 가입했으면 로그인만 합니다.'], a('https://dash.cloudflare.com/?to=/:account/workers-and-pages', 'external-link', 'Cloudflare 열기'));
  const cp = psCodeBtn();
  step('서버 코드 붙여 넣고 배포하기', ['<b>Create application → Create Worker</b>(또는 Start with Hello World)를 고르고, 이름을 <b>scoreworks</b>로 적어 <b>Deploy</b>를 누릅니다.', '<b>Edit code</b>를 눌러 왼쪽 글을 모두 지우고, 복사한 코드를 붙여 넣은 뒤 다시 <b>Deploy</b>를 누릅니다.'], cp);
  step('보관함 토큰을 서버에 맡기기', [`[GitHub에서 토큰 만들기]를 열면 이름과 권한이 미리 적혀 있습니다. <b>Only select repositories</b>에서 <b>${libRepo().split('/')[1].replace(/[^\w.-]/g, '')}</b> 하나만 고르고 <b>Generate token</b>을 눌러 나온 토큰을 복사합니다.`, 'Cloudflare의 <b>Settings → Variables and Secrets → Add</b>에서 Key에 <b>GITHUB_TOKEN</b>, Value에 토큰을 넣고 <b>Secret</b>을 체크한 뒤 <b>Add variable and deploy</b>를 누릅니다. 이 앱에는 적지 않습니다.'], a(PS_GH_TOKEN(), 'key-round', 'GitHub에서 토큰 만들기'));
  const t4 = step('서버 주소 넣기', []), r = tipNode('form', 'ps-paste'), i = document.createElement('input'), go = psBtn('btn primary', '', '연결 확인'); go.type = 'submit'; i.type = 'text'; i.id = 'psSrv'; i.placeholder = 'https://scoreworks.….workers.dev'; i.value = PS.srvIn || srv || ''; i.setAttribute('aria-label', '서버 주소'); i.autocomplete = 'off'; i.spellcheck = false; i.addEventListener('input', () => { PS.srvIn = i.value; }); r.append(i, go); r.addEventListener('submit', ev => { ev.preventDefault(); psCheck(i.value); }); t4.append(r); w.append(ol); v.append(w);
  const c = tipNode('section', 'lib-box ps-chk'), K = PS.chk; c.append(tipNode('h3', '', K && K.busy ? '살펴보는 중…' : '연결 확인이 살펴보는 것')); const ul = tipNode('ul', ''); ['서버가 보관함을 읽을 수 있는지', '서버가 보관함에 저장할 수 있는지', '초대 링크 없이는 악보 목록도 나오지 않는지', '단원에게는 총보와 다른 악기가 나가지 않는지'].forEach((t, k) => { const s = K && K.r ? K.r[k] : null, li = tipNode('li', s === true ? 'ok' : s === false ? 'no' : ''); li.innerHTML = IC(s === false ? 'x' : 'check'); li.append(tipNode('span', '', t)); ul.append(li); }); c.append(ul);
  if (K && K.msg) { const m = tipNode('p', 'ps-km ' + (K.ok ? 'ok' : 'err'), K.msg); m.setAttribute('role', 'status'); c.append(m); } if (srv) { const b = tipNode('div', 'lib-act'); b.append(psBtn('btn primary', 'list', '보여 줄 곡 고르기', () => psAdminShow('songs')), psBtn('btn', 'users', '단원 초대하기', () => psAdminShow('people'))); c.append(b); } v.append(c);
}
async function psCheck(t) {
  const m = /^(?:https?:\/\/)?([a-z0-9][a-z0-9.-]*\.[a-z]{2,})(?:[/?#].*)?$/i.exec(String(t || '').trim()), K = PS.chk = { r: null, msg: '', busy: true }; if (!m || /dash\.cloudflare\.com|github\.(com|io)/i.test(m[1])) { K.busy = false; K.msg = m ? 'Cloudflare 관리 화면 주소가 아니라, 만든 서버의 주소(….workers.dev)를 넣어 주세요.' : '서버 주소를 넣어 주세요(예: scoreworks.이름.workers.dev).'; psAdminRender(); return; }
  const srv = 'https://' + m[1].toLowerCase(); psAdminRender(); const R = [null, null, null, null];
  try {
    const no = { srv, code: '' }; let j = null; try { j = await (await psApi('/', {}, no)).json(); } catch (e) {} if (!j || j.app !== 'scoreworks') throw new Error('이 주소에서 ScoreWorks 서버를 찾지 못했습니다. 주소가 맞는지, 2번의 코드를 붙여 넣고 [Deploy]까지 눌렀는지 확인해 주세요. 방금 만들었으면 1~2분 뒤 다시 눌러 주세요.');
    if (j.v < PS_SERVER_V) throw new Error('서버 코드가 예전 것입니다. 2번의 [서버 코드 복사]로 새 코드를 붙여 넣고 [Deploy]를 눌러 주세요.');
    let c = null; try { c = await (await psApi('/check', {}, no)).json(); } catch (e) { R[0] = false; throw new Error(e.code === 'no-token' ? '서버에 비밀 값 GITHUB_TOKEN이 없습니다. 3번대로 넣고 [Deploy]를 눌러 주세요(이름의 대문자·밑줄까지 같아야 합니다).' : e.code === 'token' ? `서버가 보관함을 열지 못했습니다. 토큰을 만들 때 ${libRepo()} 저장소를 골랐는지, 토큰을 통째로 붙여 넣었는지 확인해 주세요.` : e.message); }
    R[0] = !!c.library; R[1] = !!c.write; R[3] = !!c.guard; try { await psApi('/songs', {}, no); R[2] = false; } catch (e) { R[2] = e.status === 401; }
    if (!R[1]) throw new Error('읽기는 되지만 저장이 안 됩니다. GitHub에서 그 토큰의 Contents 권한을 Read and write로 바꿔 주세요.'); if (!R[2] || !R[3]) throw new Error('서버가 허락되지 않은 악보를 막지 못합니다. 2번의 서버 코드를 다시 붙여 넣어 주세요.');
    K.r = R; PS.srvV = j.v; PS.srvIn = ''; psLs('srv', srv); const ok = ((PS.ros && PS.ros.server) === srv && !PS.rosQ.length && !PS.rosBusy) || await psRosEdit(J => { J.server = srv; }, '단원 공유 서버 연결', 0); K.ok = ok; K.msg = ok ? '모두 됩니다. 이제 보여 줄 곡을 켜고 단원을 초대하세요.' : '서버는 잘 됩니다. 다만 이 기기가 보관함에 저장하지 못해 아직 단원을 초대할 수 없습니다. 위의 안내를 봐 주세요.';
  } catch (e) { K.r = R; K.msg = e.message; } K.busy = false; psAdminRender();
}
// ---- 곡 페이지: 단원 편집본 ----
function psMedsRender(s, R) {
  if (!(PS.ros && PS.ros.server) && !(s.meds || []).length) return; const M = s.meds || [], box = tipNode('section', 'lib-box lib-edb ps-meds'), h = tipNode('div', 'lib-ph'); box.setAttribute('aria-label', '단원 편집본'); h.append(tipNode('h3', '', '단원 편집본'), tipNode('span', 'lib-hint', `단원과 파트장이 저장한 것 · ${M.filter(m => !/_관리자$/.test(m.name)).length}개`)); R.append(box); box.append(h);
  const hb = psBtn('btn ghost', 'history', '저장 기록', () => { const e = document.querySelector('#libSong .lib-hist'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); h.append(hb); if (PS.ros && PS.ros.server && PS.ros.members.some(m => !m.off)) { const g = psBtn('btn', 'users', '단원에게 허용', () => psGrantAdmin({ song: PS_CLS.nfc(s.folder) })); h.insertBefore(g, hb); } if (!M.length) { box.append(tipNode('p', 'lib-hint', '아직 없어요. 단원이 악보를 고쳐 저장하면 여기에 보여요.')); return; }
  for (const inst of ['총보'].concat(PS_CLS.INSTS)) { const L = M.filter(m => m.inst === inst); if (!L.length) continue; box.append(tipNode('h4', 'ps-ih', inst)); for (const m of L) { const r = tipNode('div', 'lib-er ed'), t = tipNode('span', 'lib-et'), sm = tipNode('small', '', '받는 중…'), cp = psBtn('btn', 'copy', '관리자 편집본으로 복사', () => psCopy(s, m, cp)), op = psBtn('btn', 'play', '열기', () => psAdminOpen(s, m)); cp.disabled = op.disabled = true; t.append(tipNode('b', '', m.name), sm); r.append(psIco('pencil'), t); if (!/_관리자$/.test(m.name)) r.append(cp); r.append(op); box.append(r);
    psMed(m).then(J => { sm.textContent = [J.by === 'admin' ? '관리자가 공유한 것' : J.who && !m.name.includes(J.who) ? J.who : '', `음 ${countEdits(J.data)}곳`, libWhen(J.at)].filter(Boolean).join(' · '); cp.disabled = op.disabled = false; }).catch(() => { sm.textContent = '받지 못했습니다.'; }); } }
  box.append(tipNode('p', 'lib-hint', '열어 봐도 단원 것은 바뀌지 않습니다. 고쳐서 쓰려면 관리자 편집본으로 복사하세요.'));
}
async function psMed(m) { const J = await libJson(m.id); if (!J || J.format !== 'scoreworks-member-edit' || !J.data || !J.data.fp) throw new Error('편집본을 읽지 못했습니다.'); return J; }
async function psAdminOpen(s, m) {
  let J; try { J = await psMed(m); } catch (e) { showMsg(e.message); return; } const f = psFiles(s).concat(s.olds || []).find(f => f.sha === J.fileId) || { sha: J.fileId, name: J.file, path: `${s.folder}/${J.file}`, size: 0 }; await libOpen(s, f === s.full ? 'full' : 'parts', null, f); if (!LIB.cur || LIB.cur.folder !== s.folder || !edFps().includes(J.data.fp)) return;
  const id = psFid(s.folder, m), js = JSON.stringify(J.data.lines || {}); edRec(J.data.fp).E[id] = { name: m.name, title: J.data.title || '', file: J.file, lines: JSON.parse(js), orig: js, rcv: 1, by: J.who || '', who: J.who || '', updated: J.at, at0: J.at }; edSwitch(id, true); showMsg(`'${m.name}'을(를) 열었습니다. 고치면 단원 것은 그대로 두고 새 관리자 편집본이 시작됩니다.`);
}
async function psCopy(s, m, btn) {
  if (btn) btn.disabled = true; try {
    if (LIB.cur && LIB.cur.folder === s.folder && (LIB.dirty || LIB.timer || LIB.saving)) { await libSaveNow(); if (LIB.saving) await LIB.saving; }
    const M = await psMed(m), f = psFiles(s).concat(s.olds || []).find(f => f.sha === M.fileId) || { path: `${s.folder}/${M.file}` }, now = new Date().toISOString(); let nm = m.name;
    for (let n = 0; ; n++) {
      const head = await libHead(), [g, I] = await Promise.all([libGetJson(`${s.folder}/${LIB_SONG_JSON}`, head.commit), libGetIndex(head.commit)]), J = g && g.J && g.J.format === 'scoreworks-song' ? g.J : { format: 'scoreworks-song', v: 1, title: libTitle(s), files: {}, settings: {}, edits: {} }; if (g && g.J && g.J.format !== 'scoreworks-song') throw new Error('scoreworks.json을 읽지 못했습니다.');
      const has = new Set(libEds(J, libTitle(s)).map(x => x.name)); nm = m.name; for (let k = 2; has.has(nm); k++) nm = `${m.name} ${k}`; J.files = Object.assign({}, J.files, { [M.data.fp]: f.path }); J.edits = Object.assign({}, J.edits, { [libEdKey(edNewId(), M.data.fp)]: { name: nm, file: M.file, title: M.data.title || '', at: now, by: libDevice(), lines: M.data.lines || {} } }); J.saved = now; J.by = libDevice(); const txt = JSON.stringify(J, null, 1);
      I.songs[s.folder] = Object.assign(I.songs[s.folder] || {}, libSumOf(J), { title: libTitle(s), saved: now, by: libDevice() }); const nc = await libCommit(head, [[`${s.folder}/${LIB_SONG_JSON}`, txt], [LIB_INDEX, JSON.stringify(I, null, 1)]], `${libTitle(s)}: 단원 편집본 '${m.name}' 복사 · ${libDevice()}`); if (nc === 'retry' && n < 4) continue; if (nc === 'retry') throw new Error('그사이 보관함이 계속 바뀌어 복사하지 못했습니다.'); break;
    }
    delete LIB.hist[s.folder]; await libLoad(true); const s2 = LIB.songs.find(x => x.folder === s.folder); if (s2 && LIB.song === s.folder) { libHist(s2); libSongJson(s2); } showMsg(`'${nm}'(으)로 관리자 편집본에 복사했습니다. 단원 것은 그대로입니다.`);
  } catch (e) { showMsg(e && e.message ? e.message : '복사하지 못했습니다.'); } finally { if (btn) btn.disabled = false; }
}
// 관리자 편집본 [단원에게 공유]: 고친 음이 있는 파트보마다 그 악기 단원의 편집본 자리에 '<편집본 이름>_관리자'로(총보에서 고친 것은 파트장에게만). libShare가 커밋할 때 함께
async function psShareFiles(s, J, ed, nm) {
  if (!ed || !s || !(PS.ros && PS.ros.server)) return { files: [], text: '' }; const out = new Map(), who = new Set(), base = `${String(nm).replace(/[\\/:*?"<>|]/g, '_').slice(0, 80)}_관리자`;
  for (const [k, e] of Object.entries(J.edits || {})) {
    const [id, fp] = libEdOf(k); if (id !== ed || !e || e.gone || !countEdits(e)) continue; const p = (J.files || {})[fp], f = psFiles(s).find(f => f.path === p || (!p && f.name === e.file)); if (!f) continue; const c = psInstsOf(s, f);
    for (const inst of c.full || !c.insts.length ? ['총보'] : c.insts) { let n = base; for (let i = 2; out.has(inst + '/' + n); i++) n = `${base} ${i}`; const old = (s.meds || []).find(m => m.inst === inst && m.name === n); if (old) try { if ((await psMed(old)).by !== 'admin') n += ' 2'; } catch (x) {}
      out.set(inst + '/' + n, [`${s.folder}/${PS_DIR}/${inst}/${n}.json`, JSON.stringify({ format: 'scoreworks-member-edit', v: 1, song: s.folder, file: f.name, fileId: f.sha, inst, name: n, by: 'admin', who: '관리자', at: new Date().toISOString(), data: { fp, title: e.title || '', lines: e.lines || {} } })]); who.add(inst === '총보' ? '파트장' : inst); }
  }
  return { files: [...out.values()], text: who.size ? ` ${[...who].join('·')} 악보함에도 보입니다.` : '' };
}

// ---------- QR(바이트 모드 · 오류 복원 M · 1~10판) ----------
function psQr(text) {
  const D = [...new TextEncoder().encode(text)], EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], NB = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5], raw = v => { let r = (16 * v + 128) * v + 64; if (v > 1) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v > 6) r -= 36; } return r; };
  let v = 1; for (; v <= 10; v++) if (4 + (v > 9 ? 16 : 8) + D.length * 8 <= ((raw(v) >> 3) - EC[v] * NB[v]) * 8) break; if (v > 10) return null;
  const tot = raw(v) >> 3, cap = tot - EC[v] * NB[v], bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1); }; put(4, 4); put(D.length, v > 9 ? 16 : 8); D.forEach(b => put(b, 8)); put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0); const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 0xEC; cw.length < cap; p ^= 0xEC ^ 0x11) cw.push(p);
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; }, gen = (() => { const r = Array(EC[v]).fill(0); r[r.length - 1] = 1; let q = 1; for (let i = 0; i < EC[v]; i++) { for (let j = 0; j < r.length; j++) { r[j] = mul(r[j], q); if (j + 1 < r.length) r[j] ^= r[j + 1]; } q = mul(q, 2); } return r; })();
  const nb = NB[v], sh = nb - tot % nb, sl = Math.floor(tot / nb), B = []; for (let i = 0, k = 0; i < nb; i++) { const d = cw.slice(k, k + sl - EC[v] + (i < sh ? 0 : 1)); k += d.length; const r = gen.map(() => 0); for (const b of d) { const f = b ^ r.shift(); r.push(0); gen.forEach((g, j) => { r[j] ^= mul(g, f); }); } if (i < sh) d.push(-1); B.push(d.concat(r)); }
  const all = []; for (let i = 0; i < B[0].length; i++) for (const b of B) if (b[i] >= 0) all.push(b[i]);
  const S = v * 4 + 17, M = Array.from({ length: S }, () => Array(S).fill(0)), F = Array.from({ length: S }, () => Array(S).fill(0)), set = (x, y, d) => { M[y][x] = d ? 1 : 0; F[y][x] = 1; }; for (let i = 0; i < S; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [S - 4, 3], [3, S - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && x < S && y >= 0 && y < S) set(x, y, d !== 2 && d !== 4); }
  if (v > 1) { const n = Math.floor(v / 7) + 2, st = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, P = [6]; for (let p = S - 7; P.length < n; p -= st) P.splice(1, 0, p); P.forEach((x, i) => P.forEach((y, j) => { if ((!i && !j) || (!i && j === n - 1) || (i === n - 1 && !j)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); })); }
  const fmt = m => { let r = m; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = (m << 10 | r) ^ 0x5412, g = i => (b >>> i) & 1; for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i)); for (let i = 0; i < 8; i++) set(S - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, S - 15 + i, g(i)); set(8, S - 8, 1); }; fmt(0);   // M = 00
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = v << 12 | r; for (let i = 0; i < 18; i++) { const a = S - 11 + i % 3, c = Math.floor(i / 3), d = (b >>> i) & 1; set(a, c, d); set(c, a, d); } }
  let i = 0; for (let r = S - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let t = 0; t < S; t++) for (let j = 0; j < 2; j++) { const x = r - j, y = ((r + 1) & 2) === 0 ? S - 1 - t : t; if (!F[y][x] && i < all.length * 8) { M[y][x] = (all[i >>> 3] >>> (7 - (i & 7))) & 1; i++; } } }
  const MK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2], F0 = F.map(r => r.slice());
  const flip = m => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (!F0[y][x] && MK[m](x, y) === 0) M[y][x] ^= 1; }, cost = () => { let c = 0, dk = 0; for (let y = 0; y < S; y++) for (const at of [x => M[y][x], x => M[x][y]]) { let run = 0, s = ''; for (let x = 0; x < S; x++) { run = x && at(x) === at(x - 1) ? run + 1 : 1; if (run === 5) c += 3; else if (run > 5) c++; s += at(x); } for (const p of ['10111010000', '00001011101']) c += 40 * (s.split(p).length - 1); } for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { dk += M[y][x]; if (x && y && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) c += 3; } return c + Math.floor(Math.abs(dk * 20 - S * S * 10) / (S * S)) * 10; };
  let best = 0, bc = Infinity; for (let m = 0; m < 8; m++) { flip(m); fmt(m); const c = cost(); if (c < bc) { bc = c; best = m; } flip(m); } flip(best); fmt(best); return M;
}
function psQrSvg(t) { const M = psQr(t); if (!M) return ''; const n = M.length + 8; let d = ''; M.forEach((r, y) => r.forEach((b, x) => { if (b) d += `M${x + 4} ${y + 4}h1v1h-1z`; })); return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" aria-hidden="true"><path d="M0 0h${n}v${n}H0z" fill="#fff"/><path d="${d}" fill="#1B1F2A"/></svg>`; }

// ---------- 시작 ----------
function psBoot() {
  $('psWho').addEventListener('click', psWhoMenu); $('psAdmBtn').addEventListener('click', () => psAdminShow(PS.ros && PS.ros.server ? 'songs' : 'server'));
  const inv = $('psInvBtn'), box = $('psInvBox'), open = () => { if (!box.childNodes.length) { const c = psCard('folder-open', '', '초대 링크 붙여 넣기', '아이폰은 홈 화면 앱과 사파리가 기억을 따로 해요. 받은 링크를 한 번만 붙여 넣으면 돼요.'); psPasteBox(c, '악보함 열기'); c.append(psBtn('btn ghost', '', '닫기', () => { box.hidden = true; psLs('noinv', '1'); })); box.append(c); } box.hidden = false; }; inv.addEventListener('click', open);
  const hash = () => { const P = psParse(location.hash); if (P) { psJoin(P); return true; } return false; }; window.addEventListener('hashchange', hash);
  if (psLead()) ghSaveVis(); if (!hash()) { libTab(''); if (psOn()) psLoad(false); else if (psLead()) { if (LIB.tab !== 'lib') psMe(); else libLoad(false); if (psPend()) psFlush(); } else if (!libOn() && !psLs('noinv') && A2HS_IOS && (navigator.standalone || matchMedia('(display-mode: standalone)').matches)) open(); }
  window.addEventListener('online', () => { if (psOn()) { PS.at = 0; psLoad(true).then(psFlush); } }); document.addEventListener('visibilitychange', () => { if (!psOn()) return; if (document.visibilityState === 'hidden') { if (psPend()) psFlush(); } else if (!$('psView').hidden && Date.now() - PS.at > 60000) psLoad(true); else if (psPend()) psFlush(); });
  let w = innerWidth >= 700; window.addEventListener('resize', () => { const n = innerWidth >= 700; if (n !== w) { w = n; psRenderSoft(); } });
}
window.__psHash = () => psOn() || psLead() ? '#join=' + PS.me.code + '.' + PS.me.srv.replace(/^https:\/\//, '') : '';   // 463번: 카카오톡 안에서 이미 들어온 뒤 [브라우저로 열기]를 눌러도 초대가 이어지게
window.__ps = { S: PS, wait: n => { PS_WAIT_MS = n; }, links: () => psLinks(), flush: () => psFlush(), load: () => psLoad(true), ms: n => { PS_SAVE_MS = n; }, qr: psQr, ros: () => PS.ros, rosFlush: psRosFlush, parse: psParse };
