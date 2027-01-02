# 단원 공유 서버 (Cloudflare Worker)

단원·파트장이 초대 링크로 들어와 자기 악기 파트보를 열고 편집본을 저장할 때 쓰는 작은 서버입니다. 악보는 비공개 저장소(기본 `commst/scoreworks-library`)에만 있고, 서버는 거기서 그 사람이 볼 수 있는 것만 꺼내 줍니다. **관리자 한 사람이 한 번만** 설치합니다. 단원은 가입할 것이 없습니다.

## 설치 (앱 안에서도 같은 순서를 보여 줍니다: 악보 보관함 → [단원 공유] → 서버 설정)

1. https://dash.cloudflare.com 에 로그인합니다. 무료 요금제로 됩니다.
2. **Workers & Pages → Create application → Create Worker**(또는 *Start with Hello World*)를 누르고, 이름을 `scoreworks`로 적어 **Deploy**를 누릅니다.
3. **Edit code**를 눌러 들어 있던 코드를 모두 지우고, 앱의 [서버 코드 복사]로 복사한 것(`worker.js` 전체)을 붙여 넣은 뒤 **Deploy**를 누릅니다.
4. GitHub에서 이 서버만 쓸 토큰을 새로 만듭니다: Fine-grained token, **Only select repositories** → 보관함 저장소 하나만, **Contents: Read and write**.
5. Cloudflare에서 그 Worker의 **Settings → Variables and Secrets → Add** → Key에 `GITHUB_TOKEN`, Value에 토큰을 넣고 **Secret**을 체크한 뒤 **Add variable and deploy**를 누릅니다.
6. Worker 주소(`https://scoreworks.<계정 이름>.workers.dev`)를 앱의 4번 칸에 넣고 [연결 확인]을 누릅니다. 네 가지가 모두 ✓면 끝입니다.

Cloudflare 화면의 글자는 가끔 바뀝니다. 비슷한 이름의 단추를 고르면 됩니다. 토큰과 비밀번호는 앱·대화·문서 어디에도 적지 마세요. 토큰은 Cloudflare의 Secret 칸에만 넣습니다.

바꿀 수 있는 값(넣지 않아도 됨): `REPO`(기본 `commst/scoreworks-library`), `ORIGIN`(앱 주소, 기본 `https://commst.github.io`).

## 규칙

- 관리자는 이 서버를 쓰지 않습니다(자기 기기의 GitHub 토큰으로 보관함을 바로 엶).
- 단원: 보여 주기로 켠 곡의 자기 악기 파트보와 그 악기 편집본만. **저장은 자기 악기만**, 이름 바꾸기·지우기는 자기가 만든 것만.
- 파트장(3판부터): 서버 설정 말고는 관리자와 같음. 앱이 보관함에 묻는 것을 `/gh/…` 길로 대신 물어 줍니다(앱이 쓰는 길만, 강제로 덮기는 안 됨, 저장 기록에 이름이 남음). 토큰은 서버 밖으로 나가지 않습니다.
- 파트장이 [단원에게 공유]의 공개 공유 설정, 연주회 곡 목록, 음색까지 올리게 하려면 서버 토큰의 Repository access에 `scoreworks`도 더합니다(토큰 글자는 그대로라 Cloudflare에서 바꿀 것 없음). 안 해도 나머지는 모두 됩니다.
- 특정 곡의 총보나 다른 악기를 사람마다 더 허용할 수 있습니다(열람만 / 열람과 편집). 관리자와 파트장이 합니다. 숨긴 곡은 허용했어도 보이지 않습니다.
- 악기를 알 수 없는 파일은 단원에게 보이지 않습니다(관리자와 파트장에게만).
- 초대 코드는 명단 파일(`_단원.json`)에 해시로만 적힙니다. 링크를 가진 사람은 누구나 그 사람으로 들어올 수 있으니, 새어 나가면 명단에서 [새 링크]나 [막기].
- 바뀐 명단은 길어도 30초 안에 적용됩니다.

## 고칠 때

- 시험: `node test/server_test.mjs`(96가지). 진짜 Workers 실행기로는 `MINIFLARE=<miniflare가 든 node_modules> node test/server_test.mjs`
- 서버 코드를 새 것으로 바꾸기: Worker의 **Edit code**에서 모두 지우고 새 코드를 붙여 넣은 뒤 **Deploy**. 토큰·주소·초대 링크는 그대로입니다. 앱이 예전 코드인지 알아보고 관리자 화면에 알려 줍니다.
- 이름이 `곡이름_악기`나 `곡이름 - 악기`로 끝나면 그 악기만 봅니다(4판). 아니면 이름 전체에서 찾습니다.
- 파일 이름에서 악기를 가려내는 규칙은 `worker.js`에만 있고 build.py가 앱에 그대로 옮겨 넣습니다. 규칙을 고치면 **서버에도 새 코드를 다시 붙여 넣어야** 합니다.
