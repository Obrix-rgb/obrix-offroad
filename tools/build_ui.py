#!/usr/bin/env python3
"""index.html + stil.css + three.min.js + oyun/*.js → tek dosya HTML (APK varlığı oyun.html).
Kullanım: python3 tools/build_ui.py <ui dizini> <çıktı.html>"""
import re
import sys
from pathlib import Path


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    kok = Path(sys.argv[1])
    cikti = Path(sys.argv[2])
    html = (kok / "index.html").read_text(encoding="utf-8")
    css = (kok / "stil.css").read_text(encoding="utf-8")

    if "</style" in css.lower():
        print("HATA: stil.css içinde </style> var; gömme bozulur")
        return 1

    link = re.search(r'<link[^>]+href="stil\.css"[^>]*>', html)
    if not link:
        print("HATA: index.html içinde stil.css bağlantısı bulunamadı")
        return 1
    html = html.replace(link.group(0), "<style>\n" + css + "\n</style>")

    def yerine(m):
        dosya = m.group(1)
        icerik = (kok / dosya).read_text(encoding="utf-8")
        if "</script" in icerik.lower():
            raise SystemExit("HATA: " + dosya + " içinde </script> var; gömme bozulur")
        return "<script>\n" + icerik + "\n</script>"

    html, n = re.subn(r'<script[^>]+src="([^"]+)"[^>]*></script>', yerine, html)
    if n < 5:
        print("HATA: beklenen betik sayısı bulunamadı (" + str(n) + ")")
        return 1

    if re.search(r'<script[^>]+src=', html) or re.search(r'<link[^>]+href="stil\.css"', html):
        print("HATA: gömülmemiş kaynak kaldı")
        return 1

    cikti.write_text(html, encoding="utf-8")
    print(f"birleşik arayüz: {cikti} ({len(html)} karakter, {n} betik gömüldü)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
