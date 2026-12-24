// 357번(기능 ⑤): 홈 화면 아이콘 PNG 만들기 — 앱 머리의 SVG 아이콘(src/index.template.html 3줄)을 크기별로 그려 icons/에 둠
// 아이폰 홈 화면은 SVG를 못 씀(apple-touch-icon은 PNG). 둥근 모서리는 기기가 깎으므로 apple·maskable은 네모 꽉 채움
// NODE_PATH=/opt/npm-tools/node_modules node tools/make_icons.cjs
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), line = fs.readFileSync(ROOT + '/src/index.template.html', 'utf8').split('\n').find(l => l.includes('rel="icon"'));
const svg = decodeURIComponent(/href="data:image\/svg\+xml,([^"]+)"/.exec(line)[1]);
const square = svg.replace("rx='13'", "rx='0'");
const out = [['icon-192.png', 192, svg, true], ['icon-512.png', 512, svg, true], ['icon-maskable-512.png', 512, square, false], ['apple-touch-icon.png', 180, square, false]];
(async () => { const b = await chromium.launch(), p = await b.newPage({ deviceScaleFactor: 1 });
  for (const [name, n, s, transparent] of out) {
    await p.setViewportSize({ width: n, height: n });
    await p.setContent(`<html><body style="margin:0;background:transparent"><img style="display:block;width:${n}px;height:${n}px" src="data:image/svg+xml,${encodeURIComponent(s)}"></body></html>`);
    await p.waitForFunction(() => document.querySelector('img').complete);
    await p.screenshot({ path: ROOT + '/icons/' + name, omitBackground: transparent });
    console.log('icons/' + name, n);
  }
  await b.close(); })();
