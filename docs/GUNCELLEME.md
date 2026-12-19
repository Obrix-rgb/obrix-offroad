# Güncelleme yayınlama (zorunlu güncelleme akışı)

Uygulama her açılışta imzalı `update.json` dosyasını üç adresten dener:

1. `https://raw.githubusercontent.com/Obrix-rgb/obrix-offroad/main/update.json`
2. `https://github.com/Obrix-rgb/obrix-offroad/releases/latest/download/update.json`
3. `https://cdn.jsdelivr.net/gh/Obrix-rgb/obrix-offroad@main/update.json`

`kod` (versionCode) mevcut uygulamanınkinden büyükse **zorunlu güncelleme kaplaması** açılır.
Kaplama kapatılamaz: geri tuşu, menüye dönüş, oyuna giriş engellenir (`engelAcik`).

Akış:

1. Oyun açılır; kayıtlı (imzası doğrulanmış) güncelleme varsa `OR.bilgi().guncelleme` ile hemen kaplama açılır.
2. Arka planda `Guncelleme.kontrol()` üç adresi dener; imza geçerli ve `kod > mevcut` ise kaplama açılır.
3. **“GitHub'dan İndir”** → `Guncelleme.tarayicidaAc()` → `ACTION_VIEW` ile APK adresi **tarayıcıda** açılır.
   (Uygulama içi indirme/kurulum yoktur; APK'yı kullanıcı indirir ve kendisi kurar.)
4. Yeni sürüm kurulup açılınca `kod` artık güncel olduğundan kaplama görünmez.

Arayüz ayrıca 4 saniyede bir `OR.bilgi()` çağırıp `guncelleme` alanını denetler (açılışta JS hazır olmadan
gönderilen olay kaybolursa kaplama yine de açılsın diye).

## update.json biçimi

```json
{
  "surum": 1,
  "kod": 10001,
  "ad": "1.0.1",
  "url": "https://github.com/Obrix-rgb/obrix-offroad/releases/download/v1.0.1/Offroad-1.0.1.apk",
  "sha256": "APK'nın sha256'sı (hex)",
  "zorunlu": true,
  "yayin": "2026-12-20",
  "notlar": "• madde 1\n• madde 2",
  "imza": "base64(ECDSA P-256 / SHA-256)"
}
```

İmza metni (`Guncelleme.imzaMetni` ve `tools/guncelleme_imzala.py` birebir aynı):

```
OFFROAD-UPDATE-V1
<kod>
<ad>
<url>
<sha256>
<true|false>
<yayin>
<sha256Hex(notlar)>
```

- `url` **https://github.com/** ile başlamak zorundadır.
- Doğrulama anahtarı: `anahtar/guncelleme-acik-anahtar.txt` (uygulamada `Guncelleme.ACIK_ANAHTAR_B64` gömülü).
- **Özel anahtar:** `keys/guncelleme-ozel.pem` (depoda YOK; yalnız yayıncıda).

## Yeni sürüm adımları

1. `app/AndroidManifest.xml`: `android:versionName` ve `android:versionCode` (+1, örn. 10001) güncelle.
2. Yeni sürümü derle: `./build.sh` → `/home/agora/Offroad-<sürüm>.apk`
3. Tek komutla yayınla:

```sh
python3 tools/yayinla.py --notlar "• Yeni harita: ...
• Düzeltme: ..."
```

Bu komut: APK'yı derler (varsa `--apk-atla`), `v<ad>` etiketiyle GitHub Release oluşturur, APK'yı yükler,
`surumler/<ad>/taslak.json` yazar, `update.json` imzalar, commit + push eder.

## Test

`curl -s https://raw.githubusercontent.com/Obrix-rgb/obrix-offroad/main/update.json | python3 -m json.tool`
ile imzalı dosya doğrulanabilir; uygulama aynı imzayı gömülü açık anahtarla denetler.
