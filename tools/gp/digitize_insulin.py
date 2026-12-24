"""ถอดเส้นโค้งจากรูปกราฟ insulin (p035-1.webp) ตามสีของเส้น → [ชั่วโมง, ระดับ 0–1] ไว้วาดกราฟกดดูได้บนเว็บ
python3 -I tools/gp/digitize_insulin.py docs/gp/img/p035-1.webp → พิมพ์ JSON (extract.py เรียกใช้เอง)"""
import sys, json
import numpy as np
from PIL import Image


def digitize(path):
    im = np.array(Image.open(path).convert('RGB')).astype(int)
    H, W, _ = im.shape
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    dark = (r < 60) & (g < 60) & (b < 60)
    by = int(dark.sum(1).argmax())                      # เส้นแกน x
    bx = int(np.argmax(dark.sum(0)[:200]))              # เส้นแกน y
    t = dark[by + 3:by + 10].sum(0)
    ticks = [i for i in range(W) if t[i] >= 4]          # 0,5,10,15,20,25 ชม.
    pxh = (ticks[-1] - ticks[0]) / 25.0
    top = by - int(dark[:, bx].sum())                   # ปลายแกน y
    masks = {'rapid': (r > 180) & (g < 80) & (b < 80), 'reg': (r < 80) & (g > 130) & (b > 190),
             'nph': (abs(r - g) < 12) & (abs(g - b) < 12) & (r > 70) & (r < 130),
             'det': (r > 200) & (g > 170) & (g < 215) & (b > 120) & (b < 175), 'gla': (r < 80) & (g > 120) & (b < 100)}
    out = {}
    for k, m in masks.items():
        ys = {}
        for x in range(bx, W):
            col = np.nonzero(m[top:by + 2, x])[0]
            if len(col) >= 2: ys[x] = float(np.median(col)) + top
        xs = sorted(ys)
        # ตัดจุดที่กระโดด (ตัวอักษรป้ายชื่อ) — เทียบ median ของเพื่อนบ้าน ±6 คอลัมน์
        good = []
        for i, x in enumerate(xs):
            nb = [ys[xs[j]] for j in range(max(0, i - 6), min(len(xs), i + 7)) if j != i]
            if nb and abs(ys[x] - float(np.median(nb))) < 12:
                if good and x - good[-1] > 25: break          # เส้นจบแล้ว ที่เหลือคือป้าย/เส้นชี้
                good.append(x)
        pts = [[0.0, 0.0]]
        step = max(1, int(pxh / 4))                        # ทุก ~15 นาที
        last = None
        for x in good:
            if last is not None and x - last < step: continue
            h = (x - ticks[0]) / pxh; lv = max(0.0, (by - ys[x]) / (by - top))
            pts.append([round(h, 2), round(lv, 3)]); last = x
        if good:
            pts.append([round((good[-1] - ticks[0]) / pxh, 2), 0.0])
        out[k] = pts
    return out


if __name__ == '__main__':
    print(json.dumps(digitize(sys.argv[1])))
