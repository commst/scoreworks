# 사용설명서 PDF 줄이기(261번): python3 tools/manual/shrinkpdf.py manual.pdf manual-small.pdf [최대 폭 px] [JPEG 품질]
# 화면 그림(2560px, 366ppi)을 최대 폭으로 줄이고 JPEG로 — 글자는 그대로(벡터). 필요: pip install pikepdf (Pillow 포함)
import sys, io, pikepdf
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 1600
Q = int(sys.argv[4]) if len(sys.argv) > 4 else 85
pdf = pikepdf.open(src)
n = 0
for page in pdf.pages:
    for raw in list(page.images.values()):
        img = pikepdf.PdfImage(raw)
        if raw.get('/SMask') is not None or img.width <= W: continue   # 투명 그림(로고 등)·작은 그림은 그대로(화면 그림은 PNG가 더 작음)
        pil = img.as_pil_image().convert('RGB')
        pil = pil.resize((W, round(pil.height * W / pil.width)), Image.LANCZOS)
        w, h = pil.size
        buf = io.BytesIO(); pil.save(buf, 'JPEG', quality=Q, optimize=True, progressive=True)
        raw.write(buf.getvalue(), filter=pikepdf.Name.DCTDecode)
        raw.Width, raw.Height = w, h
        raw.ColorSpace = pikepdf.Name.DeviceRGB; raw.BitsPerComponent = 8
        for k in ('/DecodeParms', '/Decode'):
            if k in raw: del raw[k]
        n += 1
pdf.save(dst, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
print('images', n)
