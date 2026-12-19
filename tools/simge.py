#!/usr/bin/env python3
"""Obrix Offroad simgesi: karlı dağ + turuncu off-road aracı + gün batımı. Yalnız PIL.
Kullanım: python3 tools/simge.py   (app/res/mipmap-*/ikon.png üretir)"""
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path

N = 1024
KOK = Path(__file__).resolve().parent.parent


def kar(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def arka():
    img = Image.new("RGB", (N, N), (11, 18, 32))
    d = ImageDraw.Draw(img)
    ust, alt = (13, 27, 52), (44, 72, 112)
    for y in range(N):
        t = y / (N - 1)
        d.line([(0, y), (N, y)], fill=kar(ust, alt, t))
    # gün/ay
    parlak = Image.new("RGB", (N, N), (0, 0, 0))
    gp = ImageDraw.Draw(parlak)
    gp.ellipse([690, 130, 890, 330], fill=(255, 168, 90))
    parlak = parlak.filter(ImageFilter.GaussianBlur(10))
    img = Image.blend(img, Image.blend(img, parlak, 0.55), 0.85)
    d = ImageDraw.Draw(img)
    d.ellipse([716, 156, 864, 304], fill=(255, 196, 130))
    return img


def dağlar(img):
    d = ImageDraw.Draw(img)
    # arka dağ
    d.polygon([(0, 780), (250, 430), (560, 780)], fill=(150, 173, 201))
    d.polygon([(250, 430), (335, 545), (285, 560), (250, 520), (215, 560), (165, 545)], fill=(236, 244, 252))
    # ön dağ
    d.polygon([(330, 780), (700, 300), (1024, 780)], fill=(196, 214, 233))
    d.polygon([(700, 300), (800, 430), (745, 445), (700, 400), (655, 445), (600, 430)], fill=(248, 251, 255))
    d.polygon([(700, 300), (1024, 700), (1024, 780), (880, 780)], fill=(168, 190, 214))
    # kar zemin
    d.rectangle([0, 760, N, N], fill=(236, 243, 251))
    return img


def iz(d, pts):
    """kesikli lastik izi"""
    for i in range(0, len(pts) - 1, 2):
        a, b = pts[i], pts[i + 1]
        d.line([a, b], fill=(176, 194, 216), width=26)
        cx = (a[0] + b[0]) // 2
        d.ellipse([a[0] - 13, a[1] - 8, a[0] + 13, a[1] + 8], fill=(176, 194, 216))


def arac(img):
    d = ImageDraw.Draw(img)
    # gövde
    govde = [
        (250, 742), (258, 668), (330, 640), (410, 636), (470, 566), (628, 560),
        (700, 618), (790, 636), (816, 666), (824, 742)
    ]
    d.polygon(govde, fill=(240, 100, 16))
    # alt gölge / etek
    d.polygon([(250, 742), (824, 742), (812, 772), (262, 772)], fill=(28, 32, 40))
    # camlar
    d.polygon([(438, 640), (486, 586), (560, 582), (560, 640)], fill=(24, 44, 70))
    d.polygon([(580, 640), (580, 582), (620, 580), (676, 632), (676, 640)], fill=(24, 44, 70))
    # tekerler
    for cx in (384, 706):
        d.ellipse([cx - 92, 664, cx + 92, 848], fill=(16, 18, 22))
        d.ellipse([cx - 56, 700, cx + 56, 812], fill=(196, 204, 214))
        d.ellipse([cx - 22, 734, cx + 22, 778], fill=(60, 66, 76))
    # far + stop
    d.ellipse([790, 646, 826, 682], fill=(255, 238, 190))
    d.rectangle([256, 654, 278, 690], fill=(200, 40, 36))
    # hafif ön ışık huzmesi
    kat = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    gk = ImageDraw.Draw(kat)
    gk.polygon([(812, 650), (1024, 600), (1024, 730), (812, 684)], fill=(255, 230, 160, 70))
    kat = kat.filter(ImageFilter.GaussianBlur(18))
    img.paste(Image.alpha_composite(img.convert("RGBA"), kat).convert("RGB"))
    return img


def uret():
    img = arka()
    img = dağlar(img)
    d = ImageDraw.Draw(img)
    iz(d, [(120, 900), (300, 860), (460, 900), (620, 850), (800, 890), (1000, 820)])
    img = arac(img)
    return img


def main():
    img = uret()
    for ad, boyut in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)]:
        kucuk = img.resize((boyut, boyut), Image.LANCZOS)
        hedef = KOK / "app" / "res" / ("mipmap-" + ad) / "ikon.png"
        hedef.parent.mkdir(parents=True, exist_ok=True)
        kucuk.save(hedef)
        print("yazıldı:", hedef, kucuk.size)
    img.resize((512, 512), Image.LANCZOS).save(KOK / "docs" / "simge-onizleme.png")
    print("önizleme: docs/simge-onizleme.png")


if __name__ == "__main__":
    main()
