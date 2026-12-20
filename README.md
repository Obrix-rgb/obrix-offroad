# Obrix Offroad

Kar, çamur ve şehirde geçen, **Three.js** tabanlı 3B off-road sürüş oyunu (Android APK).
Tek başına oynanır; **aynı Wi‑Fi ağı** ya da **Wi‑Fi Direct** üzerinden arkadaşlarla birlikte oynanabilir.
Yeni sürüm çıktığında oyun açılışta **zorunlu güncelleme ekranı** gösterir; "İndir" tarayıcıyı açar,
APK'yı kullanıcı kendisi indirip kurar.

| | |
|---|---|
| Paket | `dev.obrix.offroad` |
| Sürüm | 1.3.0 (versionCode 10004) |
| Min / hedef SDK | 26 / 34 |
| Boyut | ~300 KB (arayüz + three.js gömülü) |
| Görünüm | Yatay (landscape) |

## Özellikler

**Haritalar**
- **Kar Geçidi** — karlı dağ yolu, tipi (kar yağışı), çamur lekeleri, kayalık yamaçlar, kulübeler.
- **Çamur Ormanı** — yağmurlu orman, bataklık/su, çamur, ağaçlar.
- **Şehir** — akşam/gün batımı, gökdelenler (ışıklı pencereler), 9×9 asfalt cadde ızgarası, kaldırım, sokak lambaları, parklar.
- **Zaman seçimi (Gündüz / Akşam / Gece)**: her haritada ayrı gökyüzü, sis, güneş/ay, yıldızlar; gece
  şehirde yalnız pencereler ve lambalar parlar, farlar asıl ışık kaynağı olur. Harita seçilince önerilen zaman otomatik gelir.

**Araç**
- Hazır fizik motoru kullanılmadan, bu oyun için yazılmış **4 tekerlekli araç fiziği** (yay+sönümleme süspansiyonu,
  quaternion gövde, teker başına boyuna/yanal tutunma, yüzey başına μ, el freni, vites kutusu, motor tork eğrisi).
- **Lastik seçimi**: Karma / Kar / Çamur / Asfalt — yüzey başına tutunma katsayısı değişir (haritaya göre öneri gelir).
- Yüzeyler: asfalt, kar, kar yolu, çamur, su/bataklık, toprak, çimen, kaldırım — her birinin tutunması ve sesi farklı.
- **Vinç** (🪝): ileri yöndeki en yakın ağaca halat atar, aracı çeker.
- Prosedürel SUV görünümü (gövde profili, camlar, tekerler, jantlar, tavan ışık çubuğu, farlar, stoplar),
  **gerçek spotlight farlar**, teker izleri (kar/çamur), kar tozu / çamur sıçraması / egzoz dumanı.
- **1.2.0 grafik yenilemesi**: teker boşlukları gövdeye oyulmuş yeni SUV profili (belirgin çamurluklar,
  daralan tavan, bevel), ekstrüzyon gölge + **kontak gölgesi (blob)**, gerçek gölge haritası (gölge kamerası 110 m alanı kapsıyor),
  zemine normal haritası, kar/çamur yolunda **tekerlek izli yol şeridi**, ufukta **dağ silüeti**, karlı ağaçlarda kar şapkası,
  sinematik vinyet; kapı tabelaları iki yüzlü (hangi taraftan bakarsan düz okunur).
- **1.3.0 görsel derinlik**: gökyüzü shaderında **kayan prosedürel bulutlar** (fbm), ortam haritasında ufuk halesi +
  haritaya göre zemin tonu (boya/cam yansımalarında gerçekçi tonlar); arazide **4 katmanlı splat**: kar / çamur / kaya / çimen
  dokuları (dikişsiz prosedürel doku atlası, `aSplat` ağırlık kanalı, yumuşatılmış geçişler, çamurda düşen pürüz);
  araçta **jant dudağı + lastik omzu**, gündüz farı, ayna sinyali, çamurluk önlüğü, kapı dikişi, **ön koruma borusu**,
  kaput havalandırması, yakıt kapağı, anten, **ön/arka plaka** (iki ayrı yüz, arkada yazı ters dönmez).
- Araç görselleri: `docs/arac-on.png`, `docs/arac-yan.png`, `docs/arac-arka.png`.
- **WebAudio ile sentezlenen sesler** (dosya yok): motor devrine göre ses, yol gürültüsü, kar çıtırtısı,
  çamur şapırtısı, rüzgâr, korna, çarpma, vinç.

**Oyun modları**
- **Serbest Sürüş**: keşfet, vinçle kurtar, sıfırla (↺) ve devam et. Çok oyunculuda canlı sıralama (hıza göre).
- **Meydan Okuma**: kapıları sırayla geç; süre ve rekor kaydedilir. Çok oyunculuda canlı sıralama (kapıya göre).

**Ayarlar**
- Ses aç/kapa + düzey, titreşim, **grafik kalitesi (Düşük / Orta / Yüksek)** — kalite **anında** uygulanır
  (gölge haritası 512/1024/2048, çözünürlük, yağış yoğunluğu, çizim mesafesi). Duraklat menüsünden de açılır.

**Çok oyunculu (sunucusuz, P2P)**
- **Aynı Wi‑Fi**: "Oda Kur" → arkadaşın "Yakındaki Odaları Tara" ile odanı görür ve katılır (UDP yayın keşfi + TCP).
- **Wi‑Fi Direct**: internet/router gerekmez; cihazı seç → bağlan → grup sahibi adresine otomatik bağlanır.
- Yıldız topolojisi: oda sahibi oyunu başlatır; konumlar saniyede ~18 kez yayınlanır, uzak araçlar yumuşatılır.
- **Sohbet (💬)**: lobide ve oyun içinde yazılı sohbet (Enter ile aç); korna, kapı sayısı, bitiş süresi paylaşılır.
- Oda sahibi haritayı, zamanı, modu belirler; her oyuncu kendi lastiğini seçer.

**Güncelleme**
- `update.json` ECDSA P‑256 imzalıdır; uygulamada gömülü açık anahtarla doğrulanır.
- `kod` (versionCode) uygulamanınkinden büyükse **kapatılamayan güncelleme ekranı** açılır.
- "GitHub'dan İndir" → APK adresi **tarayıcıda** açılır → kullanıcı indirir ve kurar.
- Ayrıntı: [docs/GUNCELLEME.md](docs/GUNCELLEME.md)

## Kurulum (kullanıcı)

1. GitHub Releases sayfasından `Offroad-<sürüm>.apk` dosyasını indir.
2. Kur (bilinmeyen kaynak izni gerekebilir).
3. Oyun açılır; güncelleme varsa ekran kendiliğinden kilitlenir.

## Geliştirme

```sh
./build.sh                 # /home/agora/Offroad-<sürüm>.apk üretir (aapt2 + javac + R8 + apksigner)
node tools/test_fizik.js   # arazi + araç fiziği birim testleri
node tools/test_ag.js      # çok oyunculu oturum mantığı (host + istemci)
node tools/test_arayuz.js  # sahte DOM ile arayüz smoke testi
python3 tools/simge.py     # simgeleri yeniden üret
python3 tools/yayinla.py --notlar "• madde"   # derle + Release + imzalı update.json
```

Klasörler: `app/src` (Java), `app/assets/ui` (index.html, stil.css, three.min.js, `oyun/*.js`),
`app/res` (ikon + tema), `tools/` (test ve sürüm araçları), `docs/`.

## Mimari (özet)

- **Java tarafı**: `MainActivity` (WebView + tam ekran), `Kopru` (JS köprüsü: `OR.*` ↔ `window.__or.olay`),
  `Ag` (TCP sunucu/istemci, UDP keşif, çerçeve + gzip), `WifiDirect`, `Guncelleme` (imza doğrulama, tarayıcı),
  `Kasa` (ayarlar), `Json`, `Kripto`.
- **JS tarafı** (tek HTML'e gömülür): `fizik.js` (saf matematik: arazi + araç, THREE'siz, node'da test edilir),
  `dunya.js` (tema/sahne/mesh/kapılar/minimap), `arac.js` (prosedürel araç), `efekt.js`, `ses.js`, `ag.js` (oturum),
  `uygulama.js` (menü, döngü, HUD, giriş, kamera).

Ayrıntı: [docs/MIMARI.md](docs/MIMARI.md)

## Lisans

MIT — bkz. `LICENSE`. three.js (MIT) gömülüdür.
