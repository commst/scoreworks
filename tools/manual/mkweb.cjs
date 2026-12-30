// HTML 설명서: node tools/manual/mkweb.cjs — tools/manual/manual.html(PDF와 같은 원본) + web.index.json(묶음·바로가기·색인) + web.template.html(모양·검색)
//   → manual/index.html + manual/img/*.webp. 설명서를 고치면 mkpdf.cjs와 함께 돌릴 것(그림은 바뀐 것만 다시 만듦)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const D = __dirname, OUT = path.resolve(process.argv[2] || path.join(D, '../../manual')), rd = f => fs.readFileSync(path.join(D, f), 'utf8');
(async () => {
  const cfg = JSON.parse(rd('web.index.json')); fs.mkdirSync(path.join(OUT, 'img'), { recursive: true });
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto('file://' + path.join(D, 'manual.html'));
  // 그림 → webp (긴 쪽 1600까지)
  const size = {}, used = await p.evaluate(() => [...new Set([...document.querySelectorAll('figure img')].map(i => i.getAttribute('src')))]);
  for (const s of used.concat(cfg.cards.map(c => 'img/' + c.img + '.png'))) {
    const n = path.basename(s, '.png'); if (size[n]) continue;
    const src = path.join(D, s), to = path.join(OUT, 'img', n + '.webp'), buf = fs.readFileSync(src), w0 = buf.readUInt32BE(16), h0 = buf.readUInt32BE(20), k = Math.min(1, 1600 / Math.max(w0, h0));
    size[n] = [Math.round(w0 * k), Math.round(h0 * k)];
    if (fs.existsSync(to) && fs.statSync(to).mtimeMs > fs.statSync(src).mtimeMs) continue;
    const url = await p.evaluate(async ([d, w, h]) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, w, h); return c.toDataURL('image/webp', .82); }, [buf.toString('base64'), ...size[n]]);
    fs.writeFileSync(to, Buffer.from(url.split(',')[1], 'base64'));
  }
  for (const f of fs.readdirSync(path.join(OUT, 'img'))) if (!size[path.basename(f, '.webp')]) fs.unlinkSync(path.join(OUT, 'img', f));   // 설명서에서 뺀 그림
  const r = await p.evaluate(({ cfg, size }) => {
    const warn = [], refs = [], esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    // 장마다 묶음(section)
    const chs = {}, title = {}; let c = null;
    for (const el of [...document.body.children]) { if (el.tagName === 'H2' && el.id) { c = document.createElement('section'); c.className = 'ch'; chs[+el.id.slice(1)] = c; } if (c) c.append(el); }
    const nums = new Set(); for (const c of Object.values(chs)) for (const h of c.querySelectorAll('h2,h3')) { if (!h.id) warn.push('자리 이름(id) 없는 제목: ' + h.textContent); h.removeAttribute('style'); const m = h.textContent.match(/^(\d+-\d+)\. /); if (m) { nums.add(m[1]); if (h.id !== 's' + m[1]) warn.push('번호와 id가 다름: ' + h.textContent + ' ' + h.id); } }
    const ord = cfg.groups.flatMap(g => g.ch), miss = Object.keys(chs).filter(n => !ord.includes(+n)); if (miss.length) warn.push('묶음(groups)에 없는 장: ' + miss);
    for (const n of ord) { const h = chs[n].querySelector('h2'); h.textContent = cfg.short[n] || h.textContent.replace(/^\d+\. /, ''); for (const x of chs[n].querySelectorAll('h2,h3')) title[x.id] = x.textContent; }
    // 'n장'·'17-2' → 바로가기
    for (const c of Object.values(chs)) {
      const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT), T = []; while (w.nextNode()) if (!w.currentNode.parentElement.closest('h2,h3,h4,.btn,a')) T.push(w.currentNode);
      for (const t of T) {
        const s = t.data, h = s.replace(/(^|[^\d-])(\d+-\d)(?![\d-]|마디)|(^|[^\d~])(\d{1,2})장(?![가-힣]*\s*(그림|으로))(?=[ ).,·의에과와]|$)/g, (m, a, x, b, y) => { const id = x ? (nums.has(x) ? 's' + x : '') : (chs[y] ? 's' + y : ''); if (!id) return m; refs.push(s.slice(Math.max(0, s.indexOf(m) - 12), s.indexOf(m) + 12)); return (x ? a : b) + '\u0001' + id + '\u0002' + (x || y + '장') + '\u0003'; });
        if (h !== s) { const q = document.createElement('span'); q.innerHTML = esc(h).replace(/\u0001(.*?)\u0002(.*?)\u0003/g, '<a href="#$1">$2</a>'); t.replaceWith(...q.childNodes); }
      }
    }
    // 긴 글은 두어 문장씩 띄움(괄호 안은 자르지 않음) — 화면에서 읽기 쉽게. PDF는 그대로
    const kids = el => [...el.childNodes];
    const cut = el => {
      if (el.textContent.length < 170 || el.querySelector('ul,ol,table,p,figure,br')) return;
      let dep = 0, len = 0, cur = document.createElement('span'); const out = [cur];
      for (const n of kids(el)) {
        if (n.nodeType !== 3) { if (n.nodeType === 1) { if (n.className === 't') { cur.before && out.unshift(n); continue; } len += n.textContent.length; cur.append(n); for (const ch of n.textContent) { if (ch === '(') dep++; if (ch === ')') dep = Math.max(0, dep - 1); } } continue; }
        let a = 0; const s = n.data;
        for (let i = 0; i < s.length; i++) { len++; if (s[i] === '(') dep++; else if (s[i] === ')') dep = Math.max(0, dep - 1); else if (s[i] === '.' && !dep && /[가-힣)\]]/.test(s[i - 1] || '') && /\s/.test(s[i + 1] || '') && len >= 90 && el.textContent.length > 170) { cur.append(s.slice(a, i + 1)); a = i + 2; len = 0; cur = document.createElement('span'); out.push(cur); } }
        cur.append(s.slice(a));
      }
      const sp = out.filter(x => x.className !== 't' && x.textContent.trim()); if (sp.length < 2) { el.replaceChildren(...out.flatMap(x => x.className === 't' ? [x] : kids(x))); return; }
      if (sp[sp.length - 1].textContent.trim().length < 45) { const l = sp.pop(); sp[sp.length - 1].append(' ', ...kids(l)); }
      sp.forEach(x => { x.className = 'sen'; }); el.replaceChildren(...out.filter(x => x.className === 't'), ...sp.flatMap(x => [x, ' ']));
    };
    for (const c of Object.values(chs)) for (const el of c.querySelectorAll('p,li,td,.box')) cut(el);
    // 표: 좁은 화면에서는 줄마다 카드 · 그림: webp, 누르면 크게
    for (const c of Object.values(chs)) {
      for (const t of c.querySelectorAll('table')) { const h = t.rows[0], L = [...h.cells].map(x => x.textContent.trim()); if (h.querySelector('th')) h.className = 'hd'; const jl = L[L.length - 1] === '절'; if (jl) for (const r of [...t.rows].slice(1)) r.cells[L.length - 1].dataset.m = ''; else if (L.length > 2) for (const r of [...t.rows].slice(1)) [...r.cells].forEach((d, i) => { if (i && L[i]) d.dataset.l = L[i]; }); t.className = 'st'; const w = document.createElement('div'); w.className = 'tw'; t.replaceWith(w); w.append(t); }
      for (const f of c.querySelectorAll('figure')) { const i = f.querySelector('img'), n = i.getAttribute('src').replace(/^img\/|\.png$/g, ''), cap = (f.querySelector('figcaption') || { textContent: '' }).textContent; const m = document.createElement('img'); m.setAttribute('src', 'img/' + n + '.webp'); m.width = size[n][0]; m.height = size[n][1]; m.loading = 'lazy'; m.decoding = 'async'; m.alt = cap; if (i.style.maxWidth) m.style.maxWidth = 'min(100%, 460px)'; const b = document.createElement('button'); b.type = 'button'; b.title = '그림 크게 보기'; b.append(m); i.replaceWith(b); }
    }
    const gOf = n => cfg.groups.find(g => g.ch.includes(n)).t, h3 = n => [...chs[n].querySelectorAll('h3')];
    const nav = '<div class="q"><a href="#home">첫 쪽</a><a href="#index">가나다 색인</a></div>' + cfg.groups.map(g => `<p>${esc(g.t)}</p>` + g.ch.map(n => `<a href="#s${n}" data-c="s${n}">${esc(title['s' + n])}</a>` + (h3(n).length ? `<div class="sub" hidden>${h3(n).map(h => `<a href="#${h.id}">${esc(h.textContent)}</a>`).join('')}</div>` : '')).join('')).join('');
    const home = `<h1>무엇을 하려고 하세요?</h1><p>위 칸에 찾는 말을 넣거나, 아래에서 할 일을 고르세요.</p><div class="try">${cfg.try.map(t => `<button type="button">${esc(t)}</button>`).join('')}</div><h2>자주 쓰는 일</h2><div class="cards">${cfg.cards.map(c => `<a href="#${c.to}"><img src="img/${c.img}.webp" width="${size[c.img][0]}" height="${size[c.img][1]}" alt="" loading="lazy"><b>${esc(c.t)}</b><span>${esc(c.d)}</span></a>`).join('')}</div><h2>전체 차례</h2><div class="all">${cfg.groups.map(g => `<section><h3>${esc(g.t)}</h3>${g.ch.map(n => `<a href="#s${n}">${esc(title['s' + n])}${h3(n).length ? `<small>${h3(n).slice(0, 5).map(h => esc(h.textContent.replace(/^\d+-\d+\. |\s*\(.*|\s*[:—].*/g, ''))).join(' · ')}${h3(n).length > 5 ? ' …' : ''}</small>` : ''}</a>`).join('')}</section>`).join('')}</div>`;
    // 색인: 첫소리로 묶음
    const CH = 'ㄱㄱㄴㄷㄷㄹㅁㅂㅂㅅㅅㅇㅈㅈㅊㅋㅌㅍㅎ', key = s => { const n = s.charCodeAt(0) - 0xAC00; return n >= 0 && n < 11172 ? CH[Math.floor(n / 588)] : 'A–Z'; }, G = {};
    for (const [t, to] of cfg.index) { for (const id of to.split(' ')) if (!title[id]) warn.push('색인 자리 없음: ' + t + ' → ' + id); (G[key(t)] = G[key(t)] || []).push([t, to.split(' ')]); }
    for (const c of cfg.cards) if (!title[c.to]) warn.push('바로가기 자리 없음: ' + c.to);
    const K = Object.keys(G).sort((a, b) => (a === 'A–Z') - (b === 'A–Z') || a.localeCompare(b, 'ko'));
    const index = `<h1>가나다 색인</h1><div class="jump">${K.map((k, i) => `<button type="button" data-i="${i}">${k}</button>`).join('')}</div>` + K.map((k, i) => `<section id="ix-${i}"><h2>${k}</h2><ul>${G[k].sort((a, b) => a[0].localeCompare(b[0], 'ko')).map(([t, to]) => `<li><b>${esc(t)}</b>${to.map(id => `<a href="#${id}">${esc(title[id] || id)}</a>`).join('')}</li>`).join('')}</ul></section>`).join('');
    const body = ord.map((n, i) => {
      const s = chs[n], h = s.querySelector('h2'), P = ord[i - 1], N = ord[i + 1]; s.dataset.g = gOf(n); s.hidden = true;
      h.insertAdjacentHTML('beforebegin', `<p class="crumb">${esc(gOf(n))} · ${n}장</p>`);
      if (h3(n).length > 1) h.insertAdjacentHTML('afterend', `<nav class="here" aria-label="이 장의 차례">${h3(n).map(x => `<a href="#${x.id}">${esc(x.textContent.replace(/^\d+-\d+\. /, '').replace(/\s*(\(|—).*$/, ''))}</a>`).join('')}</nav>`);
      s.insertAdjacentHTML('beforeend', `<nav class="pn" aria-label="앞뒤 장">${P ? `<a href="#s${P}"><small>앞</small>${esc(title['s' + P])}</a>` : ''}${N ? `<a class="n" href="#s${N}"><small>다음</small>${esc(title['s' + N])}</a>` : ''}</nav>`);
      return s.outerHTML;
    }).join('\n');
    return { nav, home, index, body, warn, refs, terms: cfg.index.length };
  }, { cfg, size });
  await b.close();
  if (r.warn.length) { console.error('멈춤:\n' + r.warn.join('\n')); process.exit(1); }
  const put = { NAV: r.nav, HOME: r.home, INDEX: r.index, BODY: r.body, SAME: JSON.stringify(cfg.same) };
  const h = rd('web.template.html').replace(/<!--(NAV|HOME|INDEX|BODY|SAME)-->/g, (m, k) => put[k]);
  fs.writeFileSync(path.join(OUT, 'index.html'), h);
  const im = fs.readdirSync(path.join(OUT, 'img')).reduce((a, f) => a + fs.statSync(path.join(OUT, 'img', f)).size, 0);
  console.log(`manual/index.html ${(Buffer.byteLength(h) / 1024).toFixed(0)}KB · 그림 ${Object.keys(size).length}장 ${(im / 1048576).toFixed(1)}MB · 색인 ${r.terms} · 글 안 바로가기 ${r.refs.length}`);
  if (process.env.REFS) console.log(r.refs.join('\n'));
})();
