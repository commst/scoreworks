# 연주모드 소리 따라가기 시험 (388번 시안)

`src/perform-follow.js`(크로마·어택 특징 + 온라인 DTW)를 앱 밖(Node)에서 재는 도구. 결과 파일은 `PFEVAL`(기본 `/tmp/pfeval`)에.

1. 기준 소리·연주 소리 만들기(앱이 악보로 만든 소리, `window.__pf.build`):
   `NOALL=1 node test/pffollow/render.cjs 9203ad49 $PFEVAL/ref '{}' '{"sReverb":"0","sStereo":false}'` (총보 프론티어, 켠 악기 모두)
   - 연주 흉내: `'{"speed":70}'`(느린 연습), `TEMPO='[{"start":30,"f":0.85},…]'`(중간 빠르기 바꿈), `SOLO=1`(대금 줄만), `INFO=1`(마디별 악기 → s100.info.json)
2. `node test/pffollow/eval.mjs <연주.wav> <연주.json> [잡음 dB] ["멈춤시각:초,…"]` — 마디 오차(반 마디·한 마디 안 %). `REF=<접두어>`로 기준 바꿈, `SEG="0-120,100-400"`(앞으로 되돌아가 다시 연주)
3. 실제 음원: `ffmpeg -i <샘플 저장소>/audio/frontier-voices-from-the-east.mp3 -ac 1 -ar 48000 -f f32le $PFEVAL/rec48.f32` → `node test/pffollow/eval.mjs $PFEVAL/rec48.f32 -` → `cp $PFEVAL/last.out.json $PFEVAL/rec.online.json` → `node --max-old-space-size=4000 test/pffollow/offline.mjs`(끝까지 듣고 맞춘 길과 견줌)
4. 앱 화면(가짜 마이크): `node test/pwperform.cjs 9203ad49 $PFEVAL/s100.wav pc all /tmp/pf_pc 40`

## 늘봄 실제 녹음 시험 (411번, 12-28)

사용자가 준 늘봄 합주 녹음(2026-12-19 프론티어 4:59·미락흘 9:08 — 저장소에 넣지 않음, 프로젝트 파일에 있음)으로 잼. 정답 자리는 사람이 찍은 것이 아니라 `offline.mjs`(끝까지 다 듣고 맞춘 길).

1. 기준: `NOALL=1 INFO=1 node test/pffollow/render.cjs <총보 접두어> $PFEVAL/ref '{}' '{"sReverb":"0","sStereo":false}'` — `INFO=1`이 만든 `ref.info.json`이 있으면 `eval.mjs`가 타악만 칸(`R.weak`)을 만들어 줌(앱은 `pfWeakFrames`)
2. 녹음: `ffmpeg -i 녹음.m4a -ac 1 -ar 48000 -f f32le $PFEVAL/rec48.f32` → 3번(실제 음원)과 같게 `eval.mjs … -` → `rec.online.json` → `offline.mjs`
3. `TOPT='{"need":2,"margin":0.1,"hold":0}'`처럼 따라가기 값을 바꿔 견줄 수 있음(far 400·free 200·need 4·margin 0.15·hold 60 칸)

결과(1마디 안 / 태블릿 세로 맞는 쪽 시간): 409판 프론티어 82% / 88% · 미락흘 88% / 89%(시작 4초 만에 126마디로 건너뛰어 47초) → 411판 86% / 94% · 98% / 99%. 앱이 만든 소리(100%·70%·빠르기 바꿈 100%, 잡음+멈춤 97.4 → 98.8%, 되돌아가기 99%, 쉼 없이 140초 되돌아가기 98.9 → 98.2%)와 프론티어 음반 녹음(91.3% / 96.4%)은 그대로.

## 템포대로 + 소리로 보정 (417번, 12-28)

사용자 결정: 마커(보여 줄 자리)는 **소리로는 절대 뒤로 가거나 건너뛰지 않음** — 소리로 하는 일은 빠르기 맞추기와 기다리기. 다른 자리로 옮기는 것은 연주자가 마디를 짚을 때만. 시작은 시작할 마디를 짚은 순간부터 악보 빠르기대로.

- `pfSteady(R, opt)`(src/perform-follow.js): `start(j)` → `step(j, cost, sil, rate)` = 보여 줄 칸. 따라가기(`pfTracker`, 411번 그대로)의 자리 j를 보고 빠르기만 바꿈. 값(칸 = 0.05초): pull 40 · lim 60 · boost 1 · far 300 · fast 3 · farN 10 · wait 200 · c1 0.5 · c2 0.62
- `eval.mjs`: `USE=d`(합성 시험을 보여 줄 자리로 잼), `SOPT='{"pull":40,…}'`(pfSteady 값 바꿔 견주기), `TAP=<초>`(그 시각에 시작 마디를 짚은 것처럼 — 소리를 기다리지 않음). `last.out.json` 줄 = [시각, j, cost, d, 조용함]
- 견주기(쪽 넘김·마커 뒤로 간 횟수): 늘봄 녹음 두 곡과 음반은 `/tmp/scripts/policy.py` 같은 스크립트로(저장소에 넣지 않음 — CHANGELOG 417번에 방법)

결과(1마디 안 / 맞는 쪽 시간 / 마커가 뒤로 간 횟수, 따라가기 그대로 → 417판): 프론티어 늘봄 85.6% / 93.7% / 38 → 90.0% / 98.0% / 0, 미락흘 97.8% / 99.1% / 75 → 98.8% / 98.9% / 0, 프론티어 음반 91.3% / 96.4% / 59 → 88.8% / 97.0% / 0. 시작 마디를 첫 음 0.4초 앞·뒤에 짚어도 같음. 합성 100%·70%·빠르기 바꿈 100%, 잡음+멈춤 98.0%. 멈춤 없이 되돌아가기·건너뛰기는 소리로 따라가지 않음(마디를 짚음).

## 곡 설정 빠르기 둘레로 묶기 (418번, 12-29)
- `SOPT='{"band":0.2}'`(앱 값, `base` = 연습 빠르기): pfSteady의 바탕 빠르기를 곡 설정 × 연습 빠르기의 ±band 안으로. ±10·15·20·30% 모두 맞는 쪽 프론티어 98.0~98.1%·미락흘 98.9%·음반 97.0~97.3%, 합성 100/100/100/98 — 거의 같음
- 곡 설정 빠르기 vs 늘봄 녹음(8마디 묶음): 프론티어 90~116%(전체 102%), 미락흘 ♩.=48 구간 83~90% · 그 밖 93~112%(전체 95%)
- 틀린 쪽을 보인 때·반쪽 넘기기로 못 보는 시간을 재는 방법은 CHANGELOG 418(보이는 자리 표는 연주모드에서 setPos(i, f)마다 PF.view를 받아 냄)

## 15초 넘게 늦어도 고르면 따라잡기 (422번, 12-29 — 달빛항해 유튜브 공연)
- 소리: 프로젝트 파일 `연주모드/달빛항해_유튜브_목멱2024.mp3`(저장소에 넣지 않음 — 목멱한마당 2024 '달빛항해' 공연 영상 소리, 11:16 — 음악은 0:56~10:23). 악보는 `6a8c363c`(달빛항해 Score)
  1. 기준: `NOALL=1 INFO=1 node test/pffollow/render.cjs 6a8c363c $PFEVAL/ref '{}' '{"sReverb":"0","sStereo":false}'`
  2. 녹음: `ffmpeg -ss 55.5 -to 625 -i <mp3> -ac 1 -ar 48000 -f f32le $PFEVAL/rec48.f32`(첫 음 = 1.1초) → `TAP=1.05 SOPT='{"band":0.2,"base":1}' node test/pffollow/eval.mjs $PFEVAL/rec48.f32 -` → `cp $PFEVAL/last.out.json $PFEVAL/rec.online.json` → `node --max-old-space-size=6000 test/pffollow/offline.mjs`
  3. 마커(d) 늦음: `rec.online.json` 줄 [시각, j, cost, d, 조용함]의 d를 `pfBarAt`으로 연주 순서 자리로 바꿔 `rec.offline.json`(정답)과 견줌(CHANGELOG 422 — 스크립트는 저장소에 넣지 않음)
- 공연은 9~12 도돌이를 안 함 — 정답(offline)에서 연주 순서 12~15번째가 0.05초씩. 그 도돌이를 뺀 기준은 렌더 전에 `window.__st.manualOrder`에 연주 순서(마디 인덱스 배열)를 넣어 만듦
- `SOPT`의 `sw`(기본 200칸, 0이면 ⑥ 끔)·`sc`(평균 cost 기준 0.5)로 견줌. 결과(1마디 안): sw 0 1.8% → **200칸 67.7%** → 300칸 61.3% → 400칸 49.1%. 늘봄 프론티어 90.1·미락흘 98.9·음반 88.8%는 모두 같음

## 같은 음악이 두 번이면 마커 쪽 고르기 (423번, 12-29 — 달빛항해 처음 1분 30초)
- 소리·기준·정답은 위 422번과 같음. 사용자가 '악기 소리가 들어오면 출발'로 바꾸기로 해서 **TAP 없이**(첫 소리부터) 재는 것을 기준으로, `TAP=1.05`도 함께
- `eval.mjs`는 앱과 같게 `tr.step(q, sd.pos)`(마커 자리를 줌). 예전 판과 견주기: `TOPT='{"hint":false}' SOPT='{"band":0.2,"base":1,"keep":false}'` = 422판과 같은 결과
- 값: `TOPT`의 `hintP`(0.03 — 마커에서 멀수록 더하는 칸당 값, 0이면 끔)·`hintS`(400칸). 연주 순서를 바꾼 기준(9~12 뺌·공유 설정)은 `window.__st.manualOrder`·공유 설정 tempoRows로 렌더
- 결과(1마디 안 / 처음 100초 1마디 안): 422판 77.8% / 26.8% → **423판 93.3% / 83.0%**, 첫 음에 짚기 93.3% / 83.0%, 공유 설정 89.1%, 9~12 뺌 90.2% / 95.5%. 늘봄 프론티어 90.0·미락흘 98.9·음반 88.8%, 합성 100·100·100·96.9%
