#!/usr/bin/env python3
"""Sürüm yayınla: APK derle → GitHub Release oluştur → APK'yı yükle →
taslak + sha256 ile update.json imzala → ana dala it.

Kullanım:
  python3 tools/yayinla.py --notlar "• madde 1\n• madde 2" [--taslak-var]

Gereken: git deposu (origin), ~/.gh_tok (GitHub PAT), keys/guncelleme-ozel.pem
"""
import argparse
import hashlib
import json
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
REPO = "Obrix-rgb/obrix-offroad"


def calistir(komut, **kw):
    print("+", " ".join(komut))
    return subprocess.run(komut, cwd=KOK, check=True, **kw)


def api(yol, yontem="GET", veri=None, ham=None, icerik="application/json"):
    jeton = (Path.home() / ".gh_tok").read_text().strip()
    tam = yol if yol.startswith("http") else ("https://api.github.com" + yol)
    istek = urllib.request.Request(tam, method=yontem)
    istek.add_header("Authorization", "token " + jeton)
    istek.add_header("Accept", "application/vnd.github+json")
    istek.add_header("User-Agent", "obrix-yayinla")
    if veri is not None:
        ham = json.dumps(veri).encode("utf-8")
    if ham is not None:
        istek.add_header("Content-Type", icerik)
        istek.data = ham if isinstance(ham, (bytes, bytearray)) else ham.encode("utf-8")
    try:
        with urllib.request.urlopen(istek, timeout=120) as y:
            govde = y.read()
            return y.status, (json.loads(govde) if govde else None)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "ignore")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--notlar", default="")
    ap.add_argument("--taslak", default="")
    ap.add_argument("--apk", default="")
    ap.add_argument("--zorunlu", default="true")
    ap.add_argument("--apk-atla", action="store_true")
    args = ap.parse_args()

    manifest = (KOK / "app/AndroidManifest.xml").read_text(encoding="utf-8")
    import re
    kod = int(re.search(r'android:versionCode="(\d+)"', manifest).group(1))
    ad = re.search(r'android:versionName="([^"]+)"', manifest).group(1)
    print(f"sürüm {ad} (kod {kod})")

    apk = Path(args.apk) if args.apk else Path(f"/home/agora/Offroad-{ad}.apk")
    if args.apk_atla and apk.exists():
        print("derleme atlandı:", apk)
    else:
        calistir(["./build.sh", str(apk)])
    sha = hashlib.sha256(apk.read_bytes()).hexdigest()
    print("APK sha256:", sha)

    etiket = f"v{ad}"
    durum, rel = api(f"/repos/{REPO}/releases/tags/{etiket}")
    if durum == 404:
        durum, rel = api(f"/repos/{REPO}/releases", "POST", {
            "tag_name": etiket, "name": f"Offroad {ad}",
            "body": args.notlar or f"Offroad {ad}", "draft": False, "prerelease": False
        })
    if durum >= 400:
        print("Release hatası:", durum, rel)
        return 1
    print("release:", rel.get("html_url"))

    # varlık zaten varsa sil
    for v in rel.get("assets", []):
        if v["name"] == apk.name:
            api(f"/repos/{REPO}/releases/assets/{v['id']}", "DELETE")
    durum, v = api(f"https://uploads.github.com/repos/{REPO}/releases/{rel['id']}/assets?name={apk.name}", "POST",
                   ham=apk.read_bytes(), icerik="application/vnd.android.package-archive")
    if durum >= 400:
        print("Varlık yükleme hatası:", durum, v)
        return 1
    print("APK yüklendi:", v.get("browser_download_url"))

    url = f"https://github.com/{REPO}/releases/download/{etiket}/{apk.name}"
    taslak = {
        "kod": kod, "ad": ad, "url": url, "sha256": sha,
        "zorunlu": args.zorunlu == "true", "yayin": time.strftime("%Y-%m-%d"),
        "notlar": args.notlar
    }
    tdir = KOK / "surumler" / ad
    tdir.mkdir(parents=True, exist_ok=True)
    (tdir / "taslak.json").write_text(json.dumps(taslak, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    calistir(["python3", "tools/guncelleme_imzala.py", str(tdir / "taslak.json"),
              "keys/guncelleme-ozel.pem", "update.json"])
    # update.json'u da Release'e ekle (releases/latest/download/update.json kaynağı)
    durum, gunc = api(f"https://uploads.github.com/repos/{REPO}/releases/{rel['id']}/assets?name=update.json", "POST",
                      ham=(KOK / "update.json").read_bytes(), icerik="application/json")
    if durum >= 400:
        print("uyarı: update.json release varlığı yüklenemedi:", durum, gunc)
    else:
        print("update.json release varlığı:", gunc.get("browser_download_url"))

    calistir(["git", "add", "-A"])
    calistir(["git", "commit", "-m", f"Offroad {ad}: sürüm yayını (kod {kod})"])
    calistir(["git", "push", "origin", "HEAD:main"])
    calistir(["git", "push", "origin", "HEAD:master"])
    print("Bitti: update.json itildi →", url)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
