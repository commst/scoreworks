# ScoreWorks 빌드: src/ + banks/ → dist/
#   dist/index.html        한 파일 판 (악기·장구 녹음까지 모두 포함, 이 파일 하나로 인터넷 없이도 됨 — 화면 시험은 이것을 씀)
#   dist/split/index.html  가벼운 판 (banks/ 폴더와 함께 올림, 고른 악기 녹음·장구 녹음(banks/perc.json)만 받아 옴)
#   index.html, version.json, banks/perc.json  GitHub Pages로 내보내는 판(277번부터 = 가벼운 판, 약 1.3MB)과 판 번호
import re, json, base64, os, glob, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
src = lambda f: open(os.path.join(ROOT, 'src', f), encoding='utf-8').read()
strip = lambda s: re.sub(r'^import .*\n', '', re.sub(r'^export ', '', s, flags=re.M), flags=re.M)
banks = sorted(os.path.basename(f)[:-5] for f in glob.glob(os.path.join(ROOT, 'banks', '*.json')) if not f.endswith('perc.json'))   # perc.json = 장구·타악 녹음(277번), 악기 녹음이 아님
meta = {n: json.load(open(os.path.join(ROOT, 'banks', n + '.json'))) for n in banks}
ranges = {n: [min(c[1] for c in m), max(c[1] for c in m)] for n, m in meta.items()}
parser = '\n'.join(strip(src(f)) for f in ['outline-templates.js', 'outline-glyphs.js', 'score-parser.js', 'part-align.js', 'musicxml.js'])
import datetime
# 판 번호(한국 시각). 화면 아래에 보이고, 웹 주소에서는 version.json과 견줘 새 판 알림을 띄운다
VER = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime('%Y-%m-%d %H:%M')
# 460번: 파일 이름 → 악기 규칙은 중간 서버(server/worker.js)에 있는 것을 그대로 앱에도(관리자 화면이 서버와 똑같이 보여 주게)
W = open(os.path.join(ROOT, 'server', 'worker.js'), encoding='utf-8').read()
wk = W[W.index('// ---------- 파일 이름 → 악기'):W.index('// ---------- GitHub ----------')] + re.search(r'^const cleanName = .*$', W, re.M).group(0)
h = (src('index.template.html').replace('/*__VERSION__*/', VER).replace('/*__BANK_RANGES__*/{}', json.dumps(ranges)).replace('/*__SAMPLES__*/', '/*__SAMPLES__*/null')
     .replace('/*__PARSER__*/', parser).replace('/*__ENGINE__*/', strip(src('audio-engine.js'))).replace('/*__MELODY__*/', strip(src('melody-engine.js')))
     .replace('/*__STUDIO__*/', src('studio-bundle.js')).replace('/*__FOLLOW__*/', strip(src('perform-follow.js'))).replace('/*__NOSLEEP__*/', strip(src('pf-nosleep.js'))).replace('/*__GESTURE__*/', strip(src('pf-gesture.js'))).replace('/*__RECBOX__*/', strip(src('rec-box.js'))).replace('/*__REC__*/', strip(src('practice-rec.js')))
     .replace('/*__PARTSHARE__*/', src('part-share.js').replace('/*__CLASSIFY__*/', wk)).replace('/*__STARTGUIDE__*/', src('start-guide.js')))   # Studio 기능 묶음(전역 SWS) — src/studio/*.ts를 고치면 먼저 node tools/build-studio.mjs
mm = re.match(r'(<title>.*?</title>\s*<meta[^>]*>\s*(?:<(?:link|meta)[^>]*>\s*|<script>[^<]*</script>\s*)*<style>.*?</style>)(.*)', h, re.S)   # 357번: 머리에 manifest·theme-color 등 meta도, 387번: 짧은 <script>(설치 제안 받기)도
doc = ('<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
       '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}[hidden]{display:none!important}img{max-width:100%}body{margin:0}</style>\n'
       + mm.group(1) + '\n</head>\n<body>' + mm.group(2) + '\n</body>\n</html>\n')
os.makedirs(os.path.join(ROOT, 'dist', 'split', 'banks'), exist_ok=True)
# 가벼운 판: 장구·타악 녹음(samples.json)은 banks/perc.json으로 따로(앱이 처음에 받아 옴 — 277번)
open(os.path.join(ROOT, 'dist', 'split', 'index.html'), 'w', encoding='utf-8').write(doc)
perc = json.dumps(json.loads(src('samples.json')), ensure_ascii=False, separators=(',', ':'))
for d in (os.path.join(ROOT, 'banks'), os.path.join(ROOT, 'dist', 'split', 'banks')):
    fp = os.path.join(d, 'perc.json')
    if not os.path.exists(fp) or open(fp, encoding='utf-8').read() != perc: open(fp, 'w', encoding='utf-8').write(perc)
for n in banks:
    for ext in ('.mp3', '.json'): shutil.copy(os.path.join(ROOT, 'banks', n + ext), os.path.join(ROOT, 'dist', 'split', 'banks', n + ext))
# 한 파일 판
one = doc.replace('/*__SAMPLES__*/null', src('samples.json').strip(), 1).replace('/*__EMBEDDED_BANKS__*/{}', json.dumps({n: {'meta': meta[n]} for n in banks}, separators=(',', ':')))
blobs = ''.join(f'<script type="text/plain" id="bank-{n}">' + base64.b64encode(open(os.path.join(ROOT, 'banks', n + '.mp3'), 'rb').read()).decode() + '</script>\n' for n in banks)
one = one.replace('</body>', blobs + '</body>')
open(os.path.join(ROOT, 'dist', 'index.html'), 'w', encoding='utf-8').write(one)
# GitHub Pages: 저장소 맨 위 index.html(가벼운 판 — 277번, 예전에는 16MB 한 파일 판) + version.json (새 판 알림용)
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(doc)
open(os.path.join(ROOT, 'version.json'), 'w', encoding='utf-8').write(json.dumps({'v': VER}, ensure_ascii=False))
# 357번(인터넷 없이 쓰기): 서비스 워커 src/sw.js → 맨 위 sw.js(와 dist/split/). 녹음 파일 해시를 넣어 녹음이 바뀔 때만 sw.js가 바뀜(새로 받게)
import hashlib
hb = hashlib.sha1()
for f in sorted(glob.glob(os.path.join(ROOT, 'banks', '*'))): hb.update(os.path.basename(f).encode()); hb.update(open(f, 'rb').read())
sw = src('sw.js').replace('/*__BANKS_HASH__*/', hb.hexdigest()[:10], 1)
for d in (ROOT, os.path.join(ROOT, 'dist', 'split')):
    fp = os.path.join(d, 'sw.js')
    if not os.path.exists(fp) or open(fp, encoding='utf-8').read() != sw: open(fp, 'w', encoding='utf-8').write(sw)
print('dist/index.html', len(one), '| index.html = dist/split/index.html', len(doc), '| version.json', VER)
# 옛 브라우저 문법 검사(113번): ES2020을 넘는 문법이 있으면 Safari 13.x 등에서 앱이 시작되지 않는다
try:
    if any(subprocess.run(['node', os.path.join(ROOT, 'test', 'syntaxcheck.cjs'), os.path.join(ROOT, f), '2020']).returncode for f in ('index.html', 'dist/index.html', 'sw.js')):
        sys.exit('빌드 중단: 옛 브라우저가 읽지 못하는 문법이 있음 (위 줄을 고칠 것)')
except FileNotFoundError:
    print('syntaxcheck: node 없음 — 건너뜀')
