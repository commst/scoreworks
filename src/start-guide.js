// ---------- 462번: 첫 접속 사용 안내(사용자 1-2) — 재생 / 편집 / 연주모드·녹음 / 악보 보관함을 화면 그림 한 장씩, 좌우로 밀어 넘김 ----------
// 첫 화면일 때 앱을 열 때마다(같은 탭에서 새로 고침은 빼고) 한 번. [다음부터 이 안내 보지 않기] = 이 기기에서 그만(hapju-start-guide). [프로그램 사용법]의 [화면 안내]로 언제든 다시
// 초대 링크로 들어온 단원·파트장(PS.me)은 역할별 사용법(psGuide)이 먼저 — 그것을 그만 보기로 한 뒤에만 이 안내가 저절로 나옴(둘이 겹치거나 잇달아 뜨지 않게)
// 그림 guide/*.webp(-m = 휴대폰)는 tools/manual/capguide.cjs로 찍음. 한 파일 판(file://)에서는 저절로 뜨지 않음(화면 시험도 이 판)
var SG_KEY = 'hapju-start-guide', SG_WIDE = '(min-width: 700px)';
var SG = [
  { k: 'play', t: '재생', h: '악보대로 들어 보기', l: ['<b>▶</b>를 누르면 악보대로 소리가 나요', '<b>속도</b>를 느리게, 빠르게 바꿔요', '<b>마디</b>를 누르면 그 마디부터 들려요'] },
  { k: 'edit', t: '편집', h: '틀린 음 고치기', l: ['<b>[편집]</b>을 켜고 고칠 음을 눌러요', '<b>음표판</b>에서 길이와 높이를 바꿔요', '<b>[저장]</b>하면 원본은 그대로, 편집본이 따로 남아요'], n: '편집은 태블릿이나 컴퓨터에서 할 수 있어요.' },
  { k: 'perform', t: '연주모드·녹음', h: '종이 악보 대신 펼쳐 놓고 연주하기', l: ['<b>[연주모드]</b>에서 <b>시작</b>을 누르고 연주해요', '<b>연주 소리</b>를 듣고 쪽이 저절로 넘어가요', '<b>[녹음]</b>을 누르면 연습이 녹음돼요'] },
  { k: 'library', t: '악보 보관함', h: '내 악보 모아 보기', l: ['<b>초대 링크</b>로 들어오면 내 악기 악보가 모여 있어요', '<b>▶</b>를 누르면 악보가 바로 열려요', '내 PDF는 <b>[이 기기에서 열기]</b>로 열어요'] }
];
function sgOff(v) { try { if (v === undefined) return localStorage.getItem(SG_KEY) === '1'; if (v) localStorage.setItem(SG_KEY, '1'); else localStorage.removeItem(SG_KEY); } catch (e) {} return false; }
function sgOpen() {
  if (document.querySelector('.sg-back')) return;
  const was = document.activeElement, back = tipNode('div', 'edit-back sg-back'), dlg = tipNode('div', 'edit-dlg sg-dlg'), nav = tipNode('div', 'sg-nav'), view = tipNode('div', 'sg-view'), base = /^https?:/.test(location.href) ? location.href : 'https://commst.github.io/scoreworks/';
  dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-label', 'ScoreWorks 사용 안내'); view.tabIndex = -1;
  let at = 0, to = -1, tt = 0; const tabs = [], pages = [];
  const go = (i, now) => { i = Math.max(0, Math.min(SG.length - 1, i)); set(i); const x = pages[i].offsetLeft - pages[0].offsetLeft; if (now || matchMedia('(prefers-reduced-motion: reduce)').matches || !('scrollBehavior' in view.style)) view.scrollLeft = x; else { to = i; clearTimeout(tt); tt = setTimeout(() => { to = -1; }, 900); view.scrollTo({ left: x, behavior: 'smooth' }); } };   // to: 미끄러지는 동안 지나치는 안내를 지금 것으로 잡지 않게(빠르게 두 번 누를 때)
  const set = i => { at = i; tabs.forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); pages.forEach((p, k) => p.setAttribute('aria-hidden', String(k !== i))); prev.disabled = !i; next.disabled = i === SG.length - 1; };
  const arrow = (ic, lab, d) => { const b = tipNode('button', 'sg-ar ' + (d < 0 ? 'l' : 'r')); b.type = 'button'; b.innerHTML = IC(ic); b.setAttribute('aria-label', lab); b.addEventListener('click', () => go(at + d)); return b; };
  const prev = arrow('chevron-left', '앞 안내', -1), next = arrow('chevron-right', '다음 안내', 1);
  SG.forEach((s, i) => {
    const b = tipNode('button', 'sg-tab', s.t); b.type = 'button'; b.addEventListener('click', () => go(i)); tabs.push(b); nav.append(b);
    const p = tipNode('section', 'sg-page'), pic = document.createElement('picture'), src = document.createElement('source'), img = document.createElement('img'), tx = tipNode('div', 'sg-tx'), ol = tipNode('ol', 'sg-l');
    p.setAttribute('aria-label', s.t); src.media = SG_WIDE; src.srcset = new URL('guide/' + s.k + '.webp', base).href; img.src = new URL('guide/' + s.k + '-m.webp', base).href; img.alt = s.t + ' 화면'; img.draggable = false; img.addEventListener('error', () => { pic.hidden = true; });   // 그림을 못 받으면 글만
    pic.className = 'sg-pic'; pic.append(src, img); tx.append(tipNode('h2', '', s.h)); for (const t of s.l) { const li = tipNode('li', ''), q = tipNode('span', ''); q.innerHTML = t; li.append(q); ol.append(li); } tx.append(ol); if (s.n) tx.append(tipNode('p', 'sg-n', s.n)); p.append(pic, tx); pages.push(p); view.append(p);
  });
  const lab = tipNode('label', 'sg-c'), cb = document.createElement('input'), ok = tipNode('button', 'btn primary', '닫기'), ft = tipNode('div', 'sg-ft'), mid = tipNode('div', 'sg-mid');
  cb.type = 'checkbox'; cb.id = 'sgNo'; cb.checked = sgOff(); cb.addEventListener('change', () => sgOff(cb.checked)); lab.append(cb, ' 다음부터 이 안내 보지 않기'); ok.type = 'button'; ok.id = 'sgClose';
  const onSize = () => go(at, true), close = () => { back.remove(); document.removeEventListener('keydown', key, true); removeEventListener('resize', onSize); if (was && was.isConnected && was.focus) was.focus(); };
  const key = ev => {
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); return; }
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); ev.stopPropagation(); go(at + (ev.key === 'ArrowRight' ? 1 : -1)); return; }
    if (ev.key === 'Tab') { const f = [...dlg.querySelectorAll('button:not(:disabled), input')], i = f.indexOf(document.activeElement); if (i < 0 || (ev.shiftKey ? !i : i === f.length - 1)) { ev.preventDefault(); f[ev.shiftKey ? f.length - 1 : 0].focus(); } }
  };
  for (const e of ['touchstart', 'pointerdown', 'wheel']) view.addEventListener(e, () => { to = -1; }, { passive: true });
  view.addEventListener('scroll', () => { if (to >= 0) return; const i = Math.round(view.scrollLeft / (view.clientWidth || 1)); if (i !== at && pages[i] && Math.abs(view.scrollLeft - i * view.clientWidth) < view.clientWidth * .2) set(i); }, { passive: true });
  ok.addEventListener('click', close); back.addEventListener('click', ev => { if (ev.target === back) close(); }); document.addEventListener('keydown', key, true); addEventListener('resize', onSize);
  mid.append(view, prev, next); ft.append(lab, ok); dlg.append(nav, mid, tipNode('p', 'sg-h', '옆으로 밀면 다음 안내가 나와요'), ft); back.append(dlg); document.body.append(back); set(0); ok.focus({ preventScroll: true });
}
function sgAuto() {   // 저절로 띄울 때인지
  const B = document.body.classList; let seen = ''; try { seen = sessionStorage.getItem(SG_KEY) || ''; } catch (e) {}
  if (!/^https?:$/.test(location.protocol) || sgOff() || seen || hasRealScore() || !B.contains('welcome') || B.contains('help-open') || document.querySelector('.edit-back')) return false;
  if (PS.join || /#join=/.test(location.hash) || (PS.me && !(psLsJ('guide') || {})[psLead() ? 'lead' : PS.me.leader ? 'leader' : 'member'])) return false;
  try { sessionStorage.setItem(SG_KEY, '1'); } catch (e) {} sgOpen(); return true;
}
window.__sg = { open: sgOpen, auto: sgAuto };
if ($('sgBtn')) $('sgBtn').addEventListener('click', sgOpen);
