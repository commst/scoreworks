# 436번 손짓 시험용 가짜 카메라 영상 만들기: python3 test/pwgest-mkvid.py  → $SW_ROOT/gest/hand.y4m (320×240, 24장/초, 10초 — 1.5초에 내 왼쪽으로 젓기 = 다음 쪽, 6초에 오른쪽으로 = 앞 쪽)
#   먼저 받아 둘 것($SW_ROOT/gest/): left_hands.jpg(https://storage.googleapis.com/mediapipe-assets/left_hands.jpg) · hand.task(모델) · package/(npm pack @mediapipe/tasks-vision@1.5.0)
import os
from PIL import Image
G = os.environ.get('SW_ROOT', '/home/claude') + '/gest/'; W, H, FPS = 320, 240, 24
im = Image.open(G + 'left_hands.jpg').convert('RGB').crop((40, 0, 320, 382)); a = im.convert('L').point(lambda v: 0 if v > 238 else 255); im.putalpha(a); hand = im.resize((95, 130))
bg = Image.linear_gradient('L').resize((W, H)).point(lambda v: 60 + v // 3).convert('RGB')
ease = lambda u: 0 if u < 0 else 1 if u > 1 else u * u * (3 - 2 * u)
def pos(t):
    for t0, a, b in ((1.5, .14, .86), (6.0, .86, .14)):
        if t0 - .3 < t < t0 + .75: return a + (b - a) * ease((t - t0) / .5)
    return None
with open(G + 'hand.y4m', 'wb') as f:
    f.write(b'YUV4MPEG2 W320 H240 F24:1 Ip A1:1 C420jpeg\n')
    for i in range(FPS * 10):
        acc = None; n = 4
        for k in range(n):   # 셔터 1/50초쯤의 번짐
            x = pos(i / FPS - k * .005); fr = bg.copy()
            if x is not None: fr.paste(hand, (int(x * W - 47), 60), hand)
            acc = fr if acc is None else Image.blend(acc, fr, 1 / (k + 1))
        y, cb, cr = acc.convert('YCbCr').split(); f.write(b'FRAME\n' + y.tobytes() + cb.resize((W // 2, H // 2)).tobytes() + cr.resize((W // 2, H // 2)).tobytes())
print('ok', G + 'hand.y4m')
