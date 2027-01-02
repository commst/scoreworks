# ScoreWorks Studio — Claude Code 작업 안내

국악관현악 악보 PDF를 읽어 재생·대조·편집하는 웹 앱(html 한 파일 + 녹음 banks/). 사용자는 국악관현악단 늘봄 단원들이 쓰도록 만들며, 단원은 https://commst.github.io/scoreworks/ 링크로만 씀.
**답과 문서는 한국어로.** 사용자 말투에 맞춰 쉬운 말로, 짧게.

## 먼저 읽을 것
- `HANDOFF.md` — 작업 규칙·작업 환경·샘플 목록·검사 순서·남은 과제·**사용자 할 일 목록**(맨 위 ★ 절). 새 세션은 이것부터
- `README.md` — 사용법·구조·빌드·도구·시험 목록
- `CHANGELOG.md` — 고친 내용(번호 순, 지금 471번까지 — 322~324는 파트보 보완). 새 항목은 `## YYYY-MM-DD (번호) · 제목` + 원인·고친 것·시험

## 작업 규칙 (사용자 요구 — 꼭 지킬 것)
1. **고칠 때마다 함께 갱신**: CHANGELOG.md(날짜+번호), README.md(사용법·구조가 바뀌면), HANDOFF.md(진행 메모), 앱 안 업데이트 이력(`src/index.template.html`의 `<template id="histTpl">` — 날짜 section, 기능은 `<h4>기능 업데이트 <small>n</small>`, 버그는 접힌 묶음 `<details class="hbug"><summary>버그 수정 <small>n건</small>…`, 개수 맞출 것), 사용법이 바뀌면 사용설명서(`tools/manual/manual.html` 한 곳만 고치면 됨 → `mkweb.cjs`로 앱 [사용법]의 HTML 설명서, `mkpdf.cjs`로 PDF — README 1-1-1)
2. **배포 = main에 올리기**(GitHub Pages). 단위 작업이 끝날 때마다 배포하고 다음으로. 답은 짧게 + 실행 링크
3. **롤백 브랜치는 더 만들지 않음**(사용자 11-30). 되돌릴 일이 있으면 git 이력의 커밋에서 파일만 되돌림(HANDOFF '롤백')
4. **올리기 전**: `git fetch origin main && git rebase origin/main` — 앱이 GitHub API로 `settings/`에 바로 커밋하므로. 공통 조상이 잘려 충돌처럼 보이면 `git rebase --abort` 후 `git fetch --deepen=200 origin main`
5. **문법은 ES2020까지**(`??=`·`||=`·`&&=`, private `#`, 정규식 lookbehind 금지) — 옛 브라우저에서 앱 전체가 멈춤. build.py가 검사함
6. **시작 때 쓰는 전역 let/const는 그 앞에 선언**(113번 — 선언 전 접근 = 앱 멈춤). 화면 코드를 고치면 `node test/pwboot.cjs dist/index.html`
7. **기존 기능을 깨지 말 것**(목표: 무결점). 단, **시험은 꼭 필요한 것만**(고친 곳에 닿는 시험 + pwboot). 전체 회귀는 해석기(score-parser.js)를 고칠 때만 — HANDOFF 4장
8. **샘플 악보 PDF는 공개 저장소에 절대 넣지 않음**(저작권) — 비공개 commst/scoreplay_sample
9. 오래 걸리는 일은 **단계마다 진행 상황을 알림**. 사용량 한도로 끊기면 묻지 말고 이어서
10. 커밋 메시지 끝에 `Co-Authored-By: Claude …` 줄
11. MusicXML 내보내기는 매우 중요(사용자가 피날레·뮤즈스코어에서 이어 편집) — 읽은 PDF와 최대한 같게. 인식과 악보가 다르면 **악보가 기준**
12. **새 대화를 시작하는 게 좋을 때는 답 끝에 "🔄 새 대화 권장"이라고 알림**(사용자 12-06) — 큰 작업이 끝나 주제가 바뀔 때, 요약이 여러 번 쌓여 앞 내용 세부가 흐려질 때, 같은 확인을 되풀이해 느려질 때

## 빌드
- `python3 build.py` → `index.html`(배포본 = 가벼운 판 약 1.5MB, 녹음은 `banks/`에서 따로 받음 — 277번) + `banks/perc.json` + `version.json`, 그리고 `dist/index.html`(한 파일 판 16MB — **화면 시험은 이것**, 올리지 않음). 고칠 곳은 `src/`(특히 `src/index.template.html`), 맨 위 index.html은 직접 고치지 않음
- build.py는 `src/sw.js` → 맨 위 `sw.js`(인터넷 없이 쓰기 서비스 워커 — 357번)도 만듦. `manifest.webmanifest`·`icons/`는 직접 둔 파일
- `src/studio/*.ts`를 고쳤으면 먼저 `node tools/build-studio.mjs`(esbuild) → `src/studio-bundle.js`
- Node·Playwright·esbuild·acorn은 `NODE_PATH=<npm-tools>/node_modules`로 찾음(이전 작업 공간은 `/opt/npm-tools/node_modules`)

## 작업 공간 (경로)
- 시험 도구는 **작업 공간 뿌리 `SW_ROOT`**(기본 `/home/claude`) 아래 `samples/`(샘플 PDF)·`scoreplay_sample/`(비공개 샘플 저장소·회귀 기준 golden)·`web/node_modules`(pdf.js)·`work/vrv`(Verovio)·`scoreplay/`(이 저장소)를 씀. 도구(Playwright·esbuild·acorn)는 `NPM_TOOLS`(기본 `/opt/npm-tools`) — 246번
- **새 환경(맥 등)**: `SW_ROOT=$HOME/sw bash tools/setup-workspace.sh` 한 번, 시험 전에는 `export SW_ROOT=$HOME/sw NPM_TOOLS=$HOME/sw/npm-tools NODE_PATH=$HOME/sw/npm-tools/node_modules`. 새 시험 스크립트도 경로는 `__SWR`(js)·`SWR`(py)·`${SW_ROOT:-/home/claude}`(sh)로 쓸 것
- 화면 시험은 Playwright(`test/pw*.cjs`), pdf.js·Verovio CDN은 시험 안에서 로컬 파일로 바꿔 끼움. 한글 파일 이름은 setInputFiles가 못 올려 `/tmp/pick-<접두어>.pdf`로 복사해 씀

## 지금 진행 중인 것 (자세한 것은 HANDOFF)
- **단원별 파트보 공유(사용자 1-2, 460)**: 초대 링크 → 자기 악기 악보함 → '파일명_이름' 저장. 앱 `src/part-share.js`, 서버 `server/worker.js`(Cloudflare, 관리자가 설치·설치 법은 server/README.md). 461: 특정 곡의 총보·다른 악기를 사람마다 허용·명단 정렬·사용법 팝업(서버 코드 2판). HANDOFF 맨 위 ★
- **원본·편집본(사용자 1-1, 456 끝)**: 원본은 늘 그대로, 고친 음은 이름 붙인 편집본에 따로(기기 `hapju-eds:`·보관함 `edits["<편집본>/<지문>"]`·공유 `S.ed`). 원본 파일을 덮어쓰는 기능은 만들지 말 것. HANDOFF 맨 위 ★
- **악보 보관함(사용자 12-28, 398~)**: GitHub 비공개 저장소 commst/scoreworks-library의 곡 폴더 총보·파트보를 관리자 기기에서 바로 열고(398 끝) 고친 것을 저절로 저장(399 끝)·새 곡 넣기·되돌리기·겹침 고르기(400 끝), 사용설명서 18장(401 끝), [새 곡 넣기] 단추는 사용자 요청으로 잠시 숨김(402), 목록으로 보기(403), 보관함 화면에서 토큰 넣기·⬇ 곡 폴더째 zip(404), 곡 페이지 경로 크게·탭 = 첫 화면(405), 버그 고치기(406 — 실제 폴더 모양: 총보 고르기·악기 이름), 처음 열 때 공유 설정 더 최근 것(407). HANDOFF 맨 위 ★
- **화면 색 테마(사용자 12-28, 409 끝)**: 위 막대 [🎨] — 자동·한지·청자·홍매·먹·남색 밤(이 기기에만). 새 화면 색은 `--c-*` 토큰으로(테마를 따르게). HANDOFF 맨 위 ★
- **연주모드(사용자 12-27, 388~)**: 무대·합주에서 종이 악보 대신 태블릿 — 4단계로 나눠 배포(1 화면·설정·무대 388 끝 → 2 내 파트 화면 + 총보 소리 389 끝 → 3 멈춤·메모 [저장] 390 끝 + [멈춤]·화면 꺼짐 막기 391 끝 → 4 확대한 채로 따라가기 392 끝 → 사용설명서 17장 393 → 마지막 점검 394 → 사용설명서·사용법 '이럴 때 이렇게' 395 → 휴대폰 [연주모드] 단추 396 → 보기에서 고른 악기만·내 악기 따로 397). HANDOFF 맨 위 ★
- **뮤즈스코어처럼 편집(사용자 12-07)**: ① 자판으로 음 넣기(265 끝) → ② 복사·붙여넣기(266 끝) → ③ 꾸밈표(267 끝) → ④ 박자·빠르기·조표(268 끝) → ⑤ 태블릿 손가락 끌기(269 끝) — **다섯 가지 모두 끝남(12-07)**
- **남은 일(12-07)**: '바로 할 만한 것' 세 가지는 끝남(271 불러오기 멈춤, 272 인식 악보 그린 뒤 처리, 273 사용설명서). 274 꺾쇠 끊김·275 정간보 다른 타악·276 나란히 빽빽한 단 글자·277 16MB 나누기·278 불러오기 속도 끝(12-08). 남은 일 목록은 모두 끝남(인식 악보 보이는 곳만 그리기·7단계 마디 나누기·합치기는 사용자 12-08 결정으로 할 일에서 뺌). 예전 순서(되돌리기·속도·사용설명서 — 252~255)는 끝남
- UI 다듬기(제안 문서 https://claude.ai/artifact/WaxbbubNVCc4Arkqo8AyfG): ①경고 접기 238 ②연습·편집 239 ③단추 240 ④보기▾ 241·검토 248 ⑤편집 도구 249 ⑥첫 사용 안내 250 ⑦사용설명서 보강(악보 불러오기 → 경우별 음 고치기 → 내보내기 따라 하기). 242 설정 칸 모양, 243·244 태블릿 세로 악보 칸, 245 율명 겹침
- 사용자 할 일 목록(HANDOFF ★ 절): 되돌리기·모두 되돌리기 단추, 속도 개선(불러오기·스크롤·끌기 랙), '보기' 여러 악보 고르기(247 끝), 문제점 5~8번(11-30: 창 줄이면 화면 잘림, 문제점 신고 창이 끌기에 사라짐, 재생 줄 마디 범위 입력에 숫자가 붙음, 연주 위치 따라가기 단추 밖으로)
- 실행 순서(사용자 11-30): 할 일 2번(252)·3번(253)·문제점 5~8번(254)·사용설명서 보강(255) 모두 끝남. 사용설명서 그림은 `tools/manual/mancap12.cjs`(README 1-1-1)
