// ScoreWorks 서비스 워커(357번, 기능 ⑤ — 인터넷 없이 쓰기). 한 번 받은 것을 이 기기에 기억해 연습실에서 인터넷이 끊겨도 열리고 악보를 읽게 함.
//  - 앱(index.html): 인터넷 먼저 — 4초 안에 안 오거나 끊겼으면 기억한 판. 받을 때마다 새 판을 기억(새 판 알림·새로 고침은 그대로)
//  - 판 번호가 고정된 CDN(pdf.js·Verovio·pdf-lib·lamejs·글꼴): 기억한 것 먼저(같은 주소는 내용이 바뀌지 않음)
//  - 녹음(banks/): 기억한 것 먼저. 녹음이 바뀌면 build.py가 아래 BANKS(녹음 파일 해시)를 바꿔 새로 받게 함
//  - 사용설명서(manual.pdf, 368번): 인터넷 먼저(설명서가 바뀌면 새 판), 끊겼으면 한 번 열 때 기억한 판. PDF 보기가 쪼개 받는 응답(Range → 206)은 기억하지 않고 통째로 한 번 따로 받아 기억
//  - HTML 설명서(manual/, 448번): 글은 앱을 처음 열 때 미리 받아 두고, 열 때마다 인터넷 먼저. 그림은 본 것만 기억. 첫 접속 사용 안내 그림(guide/, 462번)도 같음
//  - version.json·settings/·GitHub API·문제점 신고(POST)·그 밖의 주소는 손대지 않음
// 원본은 src/sw.js — build.py가 저장소 맨 위 sw.js로 씀(직접 고치지 말 것)
const BANKS = '/*__BANKS_HASH__*/';
const C_APP = 'sw-app-1', C_CDN = 'sw-cdn-1', C_BANK = 'sw-banks-' + BANKS, C_FONT = 'sw-fonts-1';   // C_FONT(379번): 메모 글꼴 — 쓴 조각만 기억
const KEEP = [C_APP, C_CDN, C_BANK, C_FONT];
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/';
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|storage\.googleapis\.com\/mediapipe-models)\//;   // 436번: 손짓(MediaPipe 손 찾기) 도구·모델도

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    try { await (await caches.open(C_APP)).addAll(['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png']); } catch (err) {}
    try { await (await caches.open(C_APP)).add('manual/index.html'); } catch (err) {}
    try { const c = await caches.open(C_CDN); for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) if (!(await c.match(PDFJS + f))) await c.add(PDFJS + f); } catch (err) {}   // 악보 읽기 도구는 미리(첫 PDF부터 인터넷 없이)
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('sw-') && !KEEP.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url), base = new URL('./', self.registration.scope);
  if (u.origin === base.origin) {
    if (!u.pathname.startsWith(base.pathname)) return;
    const rel = u.pathname.slice(base.pathname.length);
    if (req.mode === 'navigate' && (rel === '' || rel === 'index.html')) { e.respondWith(netFirst(req, C_APP, 4000, './')); return; }
    if (rel.startsWith('banks/')) { e.respondWith(cacheFirst(req, C_BANK, true)); return; }
    if (rel.startsWith('fonts/')) { e.respondWith(cacheFirst(req, C_FONT, true)); return; }
    if (rel.startsWith('icons/') || rel === 'manifest.webmanifest') { e.respondWith(cacheFirst(req, C_APP, true)); return; }
    if (rel === 'manual/' || rel === 'manual/index.html') { e.respondWith(netFirst(req, C_APP, 4000, 'manual/index.html')); return; }
    if (rel.startsWith('manual/img/') || rel.startsWith('guide/')) { e.respondWith(netFirst(req, C_APP, 4000, rel)); return; }
    if (rel === 'manual.pdf') { e.respondWith(manualPdf(req)); return; }
    return;
  }
  if (CDN.test(req.url)) e.respondWith(cacheFirst(req, C_CDN, false));
});
async function cacheFirst(req, name, noQuery) {
  const c = await caches.open(name);
  const hit = await c.match(req, { ignoreSearch: noQuery }); if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()).catch(() => {});
  return res;
}
async function netFirst(req, name, ms, key) {
  const c = await caches.open(name); let bad = null;
  const net = fetch(req).then(res => { if (res && res.ok && !res.redirected) c.put(key, res.clone()).catch(() => {}); return res; });
  try { const r = await Promise.race([net, new Promise(ok => setTimeout(ok, ms, null))]); if (r) { bad = r; if (r.ok || r.type === 'opaqueredirect') return r; } } catch (err) {}
  const hit = await c.match(key); if (hit) return hit;   // 449번: 서버가 잠깐 오류(404·5xx) 쪽을 줄 때도 기억한 판으로 — 전에는 끊겼을 때만 써서 오류 쪽이 그대로 떴음
  return bad || net;
}
async function manualPdf(req) {
  const c = await caches.open(C_APP), key = 'manual.pdf';
  try {
    const res = await fetch(req);
    if (res && res.status === 200 && !req.headers.has('range')) c.put(key, res.clone()).catch(() => {});
    else if (res && res.ok) {   // 쪼개 받기(206): 기억한 판이 없거나 판이 다르면(ETag) 통째로 한 번 받아 둠
      const et = res.headers.get('etag');
      c.match(key).then(h => { if (h && (!et || h.headers.get('etag') === et)) return; return fetch(key, { cache: 'no-store' }).then(r => { if (r.status === 200) return c.put(key, r); }); }).catch(() => {});
    }
    return res;
  } catch (err) {
    const hit = await c.match(key); if (hit) return hit;
    throw err;
  }
}
