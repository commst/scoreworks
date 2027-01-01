const __SWR = process.env.SW_ROOT || '/home/claude';
// 387번: 홈 화면 아이콘 만들기 단추 — 브라우저별 동작
// node test/pwa2hs.cjs [dist/index.html] [그림 폴더(주면 화면을 찍음)]
const { chromium } = require('playwright');
const path = require('path');
const html = path.resolve(process.argv[2] || 'dist/index.html');
const shotDir = process.argv[3] || '';
const URL0 = 'https://commst.github.io/scoreworks/';
const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  iosChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0.7204.156 Mobile/15E148 Safari/604.1',
  kakao: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 25.6.0',
  android: 'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36',
  pcChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
  pcEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36 Edg/138.0.0.0',
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  pcFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0',
};
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const PC = { viewport: { width: 1280, height: 800 } };
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) bad++; };
async function open(b, ua, vp, o = {}) {
  const ctx = await b.newContext({ ...vp, userAgent: ua, deviceScaleFactor: shotDir ? 2 : 1 }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr|commst\.github\.io).*/, r => r.abort());
  await p.route('https://commst.github.io/**', r => { const u = r.request().url(); if (u === URL0 || u.startsWith(URL0 + '?') || u.startsWith(URL0 + '#')) return r.fulfill({ path: html, contentType: 'text/html; charset=utf-8' }); const f = path.join(__dirname, '..', u.slice(URL0.length).split('?')[0]); try { require('fs').accessSync(f); return r.fulfill({ path: f }); } catch (e) { return r.abort(); } });
  if (o.standalone) await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await p.addInitScript(() => { window.__clip = ''; try { Object.defineProperty(navigator, 'clipboard', { get: () => ({ writeText: t => { window.__clip = t; return Promise.resolve(); } }) }); } catch (e) {} });
  await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto(o.file ? 'file://' + html : URL0);
  await p.waitForFunction(() => window.__appReady === 'ok', null, { timeout: 20000 });
  return { ctx, p, errs };
}
const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; }, sel);
(async () => {
  const b = await chromium.launch();
  // ① 아이폰 Safari: 첫 화면에 단추, 누르면 공유 → 홈 화면에 추가 안내
  { const { ctx, p, errs } = await open(b, UA.iphone, PHONE);
    ok(await vis(p, '#a2hsBtn'), '아이폰: 첫 화면에 단추가 보임');
    ok((await p.textContent('#a2hsBtn')).includes('홈 화면에 아이콘 만들기'), '아이폰: 단추 글자 "홈 화면에 아이콘 만들기"');
    if (shotDir) await p.screenshot({ path: shotDir + '/1-아이폰-첫화면.png' });
    await p.click('#a2hsBtn'); await p.waitForSelector('.a2hs-dlg');
    const t = await p.textContent('.a2hs-dlg');
    ok(/아이폰 Safari/.test(t) && /공유/.test(t) && /홈 화면에 추가/.test(t) && /웹 앱으로 열기/.test(t), '아이폰: 공유 → 홈 화면에 추가 → 추가 안내');
    if (shotDir) await p.screenshot({ path: shotDir + '/2-아이폰-안내.png' });
    await p.click('.a2hs-dlg .a2hs-btns button:has-text("주소 복사")'); await p.waitForTimeout(100);
    ok((await p.evaluate(() => window.__clip)) === URL0, '아이폰: 주소 복사 = 앱 주소');
    await p.keyboard.press('Escape'); ok(!(await p.$('.a2hs-dlg')), '아이폰: Esc로 닫힘');
    ok(!errs.length, '아이폰: 오류 없음 ' + errs.join(' | ')); await ctx.close(); }
  // ② 아이패드(맥 UA + 터치)
  { const { ctx, p, errs } = await open(b, UA.ipad, { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true });
    await p.click('#a2hsBtn'); const t = await p.textContent('.a2hs-dlg');
    ok(/아이패드 Safari/.test(t) && /홈 화면에 추가/.test(t), '아이패드: 아이패드 Safari 안내'); ok(!errs.length, '아이패드: 오류 없음'); await ctx.close(); }
  // ③ 아이폰 Chrome
  { const { ctx, p } = await open(b, UA.iosChrome, PHONE);
    await p.click('#a2hsBtn'); const t = await p.textContent('.a2hs-dlg');
    ok(/Chrome\(아이폰/.test(t) && /주소창 오른쪽/.test(t), '아이폰 Chrome: 주소창 공유 안내'); await ctx.close(); }
  // ④ 카카오톡 안: 바깥 브라우저로 열기 단추
  { const { ctx, p } = await open(b, UA.kakao, PHONE);
    await p.click('#a2hsBtn'); const t = await p.textContent('.a2hs-dlg');
    ok(/카카오톡 안의 브라우저/.test(t) && !!(await p.$('.a2hs-dlg button:has-text("Safari·Chrome에서 열기")')), '카카오톡: 바깥 브라우저로 열기 안내·단추');
    if (shotDir) await p.screenshot({ path: shotDir + '/3-카카오톡-안내.png' });
    await ctx.close(); }
  // ⑤ 안드로이드 Chrome: 설치 제안이 있으면 단추가 바로 설치 창(prompt)
  { const { ctx, p, errs } = await open(b, UA.android, PHONE);
    await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = (window.__prompted || 0) + 1; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); window.__bipDefault = e.defaultPrevented; });
    ok(await p.evaluate(() => window.__bipDefault === true && !!window.__bip), '안드로이드: 설치 제안을 받아 둠(작은 안내줄은 막음)');
    await p.click('#a2hsBtn'); await p.waitForTimeout(200);
    ok((await p.evaluate(() => window.__prompted)) === 1, '안드로이드: 단추 → 설치 창(prompt) 한 번');
    ok(!(await p.$('.a2hs-dlg')), '안드로이드: 설치 창이 뜨면 안내 창은 안 뜸');
    ok(/아이콘을 만들었습니다/.test(await p.textContent('#msg')), '안드로이드: 설치 뒤 알림');
    await p.evaluate(() => window.dispatchEvent(new Event('appinstalled'))); await p.waitForTimeout(50);
    ok(!(await vis(p, '#a2hsBtn')) && !(await vis(p, '.hero-a2hs')), '안드로이드: 설치 끝나면 단추 숨김');
    ok(!errs.length, '안드로이드: 오류 없음 ' + errs.join(' | ')); await ctx.close(); }
  // ⑥ 안드로이드 Chrome, 제안 없음(이미 설치 등) → 메뉴 안내 / 취소하면 다음엔 안내
  { const { ctx, p } = await open(b, UA.android, PHONE);
    await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => Promise.resolve(); e.userChoice = Promise.resolve({ outcome: 'dismissed' }); window.dispatchEvent(e); });
    await p.click('#a2hsBtn'); await p.waitForTimeout(150); ok(!(await p.$('.a2hs-dlg')), '안드로이드: 취소(dismissed)해도 안내 창은 안 뜸');
    await p.click('#a2hsBtn'); const t = await p.textContent('.a2hs-dlg');
    ok(/Chrome 오른쪽 위/.test(t) && /홈 화면에 추가/.test(t) && !!(await p.$('.a2hs-dlg .a2hs-ki use[href="#i-ellipsis-vertical"]')), '안드로이드: 두 번째는 Chrome ⋮ 메뉴 안내'); await ctx.close(); }
  // ⑦ 삼성 인터넷
  { const { ctx, p } = await open(b, UA.samsung, PHONE); await p.click('#a2hsBtn'); const t = await p.textContent('.a2hs-dlg');
    ok(/삼성 인터넷/.test(t) && /홈 화면/.test(t), '삼성 인터넷: ≡ → 페이지 추가 안내'); await ctx.close(); }
  // ⑧ PC Chrome: 글자 '바로가기 아이콘 만들기', 사용법 창에도 단추, 제안 있으면 prompt
  { const { ctx, p, errs } = await open(b, UA.pcChrome, PC);
    ok((await p.textContent('#a2hsBtn')).includes('바로가기 아이콘 만들기'), 'PC: 단추 글자 "바로가기 아이콘 만들기"');
    if (shotDir) await p.screenshot({ path: shotDir + '/4-PC-첫화면.png' });
    await p.evaluate(() => document.body.classList.remove('welcome')); await p.click('#helpBtn'); await p.waitForTimeout(300);
    ok(await vis(p, '#a2hsBtn2'), 'PC: 사용법 창 머리에 단추');
    if (shotDir) await p.screenshot({ path: shotDir + '/5-PC-사용법창.png' });
    await p.click('#a2hsBtn2'); const t = await p.textContent('.a2hs-dlg');
    ok(/Chrome/.test(t) && /페이지를 앱으로 설치/.test(t), 'PC Chrome: 제안 없으면 설치 아이콘·메뉴 안내');
    if (shotDir) await p.screenshot({ path: shotDir + '/6-PC-안내.png' });
    await p.click('.a2hs-dlg .a2hs-btns button:has-text("닫기")');
    await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = 1; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
    await p.click('#a2hsBtn2'); await p.waitForTimeout(150); ok((await p.evaluate(() => window.__prompted)) === 1 && !(await p.$('.a2hs-dlg')), 'PC Chrome: 제안 있으면 바로 설치 창');
    ok(!errs.length, 'PC: 오류 없음 ' + errs.join(' | ')); await ctx.close(); }
  // ⑨ Edge·맥 Safari·Firefox 안내 글
  for (const [n, re] of [['pcEdge', /Edge/], ['macSafari', /Dock에 추가/], ['pcFirefox', /Firefox/]]) { const { ctx, p } = await open(b, UA[n], PC); await p.click('#a2hsBtn'); ok(re.test(await p.textContent('.a2hs-dlg')), n + ': 안내 글'); await ctx.close(); }
  // ⑩ 홈 화면 앱(standalone)으로 열었을 때·파일로 열었을 때는 단추 없음
  { const { ctx, p } = await open(b, UA.iphone, PHONE, { standalone: true }); ok(!(await vis(p, '#a2hsBtn')) && !(await vis(p, '.hero-a2hs')), '홈 화면 앱으로 열면 단추 없음'); await ctx.close(); }
  { const { ctx, p } = await open(b, UA.iphone, PHONE, { file: true }); ok(!(await vis(p, '#a2hsBtn')) && !(await vis(p, '#a2hsBtn2')), '파일(file://)로 열면 단추 없음'); await ctx.close(); }
  await b.close(); console.log(bad ? `실패 ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
})();
