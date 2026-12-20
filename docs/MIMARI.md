# Mimari

## Katmanlar

```
┌──────────────────────────── Android (Java) ─────────────────────────────┐
│ MainActivity  WebView (oyun.html, tek dosya)                            │
│   Kopru (@JavascriptInterface)  ← JS: OR.*     Java → JS: window.__or.olay
│   Ag      TCP 41988..41997 + UDP 41990 keşif + gzip çerçeve             │
│   WifiDirect   p2p arayüzü → grup adresi → Ag.baglanAra                 │
│   Guncelleme   update.json (ECDSA P-256) → tarayıcı                       │
│   Kasa  SharedPreferences (ayarlar, oyun kimliği, güncelleme kaydı)      │
└──────────────────────────────────────────────────────────────────────────┘
                │ WebView (file-less, loadDataWithBaseURL https://offroad.local/)
┌──────────────────────────── Arayüz (JS) ────────────────────────────────┐
│ fizik.js   saf matematik: Arazi (kar/camur/sehir), aracUret, adim        │
│ dunya.js   THREE: tema, gökyüzü, ışık, arazi mesh, ağaç, bina, kapılar   │
│ arac.js    prosedürel SUV, teker/askı, far/stop                          │
│ efekt.js   teker izleri + parçacıklar                                    │
│ ses.js     WebAudio sentez (motor, yol, rüzgar, korna, çarpma)           │
│ ag.js      oturum mantığı: oda, katılma, durum yayını, sohbet            │
│ uygulama.js menü, oyun döngüsü, HUD, dokunmatik, kamera, güncelleme kapısı│
└──────────────────────────────────────────────────────────────────────────┘
```

## fizik.js — arazi

- `Arazi(harita, tohum)`: 161×161 ızgara, 800 m × 800 m, 5 m aralık.
- Yükseklikler `karistir()` (tamsayı hash) + `fbm` ile üretilir → **her cihazda aynı** (çok oyunculu için şart).
- `yolUygula()`: yol çokgenine uzaklık alanı (parça başına sınırlı kutu) → yol şeridi düzleştirilir, yüzey yazılır.
- `yuzey(x,z)` → `YUZEY.*`; `YUZEYLER` tablosu μ, yuvarlanma, renk ve iz türünü taşır.
- `engelDiziniKur()` → 16 m hücrelere ayrık engel listesi; `vincAgaci()` en uygun ağacı seçer
  (önde olan tercih: skor = cos × 30 − mesafe).
- `kapilar`: yol çokgeni üzerinde sıralı geçitler (Meydan Okuma).
- `baslangic`: başlangıç noktası + yön.

## fizik.js — araç

Gövde: kütle 1800 kg, eylemsizlik (Ix, Iy, Iz) = (760, 2700, 760) kg·m², quaternion yönelim.
Dört tekerlek: bağlantı noktası gövde çerçevesinde (±0.84, −0.18, ±1.38).

Her alt adımda (60 Hz'de 2 alt adım):
1. Her teker için: bağlantı noktasının dünya konumu (quaternion), zemin yüksekliği → sıkışma `s = D − R` → `sik = s0 − s`.
2. Süspansiyon normal kuvveti `N = k·sik − c·v_up` (k=46000, c=4200), sıkışma sınırı + sert durdurucu.
3. Temas noktası hızı `v + ω×r` → teker yönü (direksiyonlu ön teker) ve sağ vektörü → boyuna (`vLong`) / yanal (`vLat`) hız.
4. Yanal kuvvet: `−vLat·14000`, `μ·N·0.92` ile sınırlı; sınırı aşarsa `teker.kayma` (duman/patinaj göstergesi).
5. Boyuna kuvvet: çekiş (motor torku × vites × son dişli / teker yarıçapı; 4 tekerden çekiş → %25),
   fren, el freni, yuvarlanma direnci; `μ·N` ile sınırlı.
6. Kuvvet ve torklar toplanır (r × F), gövde çerçevesine çevrilip eksen eylemsizlikleriyle açısal hız güncellenir.
7. Hız ve konum tümleştirilir, quaternion güncellenir; engel çarpışmaları (daire / AABB) itilir; harita sınırı.
8. Vinç, su direnci, hava direnci (0.62·|v|·v), devrilme koruması.

Vites: otomatik eşikler (24/46/72/104/150 km/s), dururken frene basınca geri vites (−1), gaza basınca 1.
Motor: tork eğrisi (tepe 3300 d/d, kenarlarda %55), 6100'de kesici, rölanti 850 d/d.

Test: `tools/test_fizik.js` — 47 kontrol (kararlılık, sürüş, fren, geri, direksiyon, devrilme, çarpışma, vinç, kapı, asfalt/kar karşılaştırması, lastikler).

## dunya.js

- `AYARLAR`: harita başına gökyüzü renkleri, sis, ışık şiddetleri, güneş yönü, yağış sayıları.
- `ZAMAN_AYAR` + `zamanAyar(harita, zaman)`: Gündüz / Akşam / Gece için AYARLAR'ın üzerine yazılan farklar
  (gökyüzü, sis, güneş/ay, `yildiz` yoğunluğu, şehirde `cephe: 'gece'` → MeshStandardMaterial + emissiveMap, `hale`).
  `AYARLAR`'ı değiştirmez. `VARSAYILAN_ZAMAN`: kar/camur → gunduz, sehir → aksam.
- `kaliteUygula(d, kalite)`: gölge haritası boyutu (512/1024/2048, gerekirse yeniden yaratılır), yağış çizim aralığı.
- `kur(renderer, arazi, kalite, zaman)`: sahneyi `zamanAyar` sonucuna göre kurar.
- **1.2.0 grafik**: `detayNormalDokusu()` (karo döşemeli sinüs dalgalarından türetilen, dikişsiz normal haritası — zeminde `normalMap`),
  `yolDokusu`/`yolSerit` (arazi.yol boyunca `BufferGeometry` şerit, teker izleri, `polygonOffset`), `daglar` (42 InstancedMesh koni + kar başlığı, ufukta 520–630 m),
  `agaclar` kar şapkası (`ayar.agacKar`), `gunes.shadow.camera` sınırlarından sonra **`sc.updateProjectionMatrix()`** (yoksa ±5 m'de kalıyordu — gölge yoktu).
- **1.3.0**: gökyüzü fragment shader'ına `bulut`/`bulutRenk`/`zaman` uniformları (kayan değer gürültüsü fbm3 ile bulut maskesi; yıldızlar bulutun altında söner).
  `cevreDoku`: zemin dairesi artık `ayar.zeminRenk` (haritaya göre yansıma tonu) + güneş yönünde parlak hale küresi.
  `katmanDokusu(tur, tohum)` → kar/çamur/kaya/çimen gri çarpan dokuları (dikişsiz periyodik değer gürültüsü; renk uzayı dönüşümü YOK).
  `splatEkle(mat, dokular)` → `onBeforeCompile` ile `aSplat` (vec4) ağırlık kanalı: `map_fragment` yerine 5 örneklemeli karıştırma,
  `roughnessmap_fragment` yerine çamurda pürüz düşürme. `araziMesh` aSplat üretir + 1 geçiş komşu ortalaması.
- `araziMesh`: PlaneGeometry(800, 800, 160, 160), köşe yükseklikleri + köşe renkleri (yüzey rengi × fbm lekesi,
  yamaç koyulaştırma), detay dokusu, `computeVertexNormals`.
- Ağaçlar: 3 InstancedMesh (gövde + 2 koni); kayalar: InstancedMesh icosahedron.
- Şehir: cephe dokulu 3 InstancedMesh bina tipi (6 yüz: yan/çatı), asfalt zemin, şerit çizgileri, kaldırımlar,
  sokak lambaları (direk + ampul + Points hale), park ağaçları.
- Kapılar: direk + bayrak + tabela + sıradaki kapıda yanan ışık sütunu (`kapiVurgula`).
- Yağış: `Points` (kar: yuvarlak doku, yağmur: damla dokusu), kamera çevresinde sarılır.
- `miniCiz(arazi, 156)`: haritanın bir kez 2B çizimi (minimap zemini).
- `yokEt`: sahnedeki geometri/malzeme/dokuları serbest bırakır (paylaşılan EF nesneleri hariç).

## arac.js

- `PROFIL` (z,y) noktaları → `ExtrudeGeometry` gövde; camlar, ızgara, farlar, stoplar, aynalar, tavan rafı,
  ışık çubuğu, snorkel, yedek lastik, egzoz, çamurluk kaşları.
- **1.2.0**: `PROFIL` içine tekerlek boşlukları oyuldu (gövde artık tekerleklerin üstünden geçiyor), üst kısımda tumblehome (`y > 0.42` → x daralması),
  `blobDokusu()` kontak gölgesi (gövdeyle eğilen yumuşak elips), rötuşlanmış malzeme pürüzleri, bevel 3 segment.
- **1.3.0**: `tekerYap` jant dudağı + lastik omzu torusları; `plakaDokusu()` (OBX 06); gündüz farı (DRL), ayna sinyali, çamurluk önlüğü,
  kapı dikişi (koyu boya), ön koruma borusu (krom), kaput havalandırmaları, yakıt kapağı, anten, ön/arka plaka (arkada `rotation.y = π`).
  `boya.envMapIntensity` 1.35; cam 1.9 / krom 1.5 / jant 1.3.
- `tekerYap`: lastik silindiri + jant + göbek + 5 kol; `grup.rotation.y` direksiyon, `don.rotation.x` dönüş.
- `guncelle(g, a)`: gövde konumu/quaternion, teker askı yüksekliği (`baglantiY − (s0 − sik)`) ve dönüşü, stop ışığı.
- Kendi aracında 2 SpotLight far; diğerlerinde yok (görsel ampul yeterli).

## efekt.js

- İzler: 900 dörtgenlik halka tampon (`BufferGeometry`, vertex renkleri), tekerin 0.4 m'de bir bıraktığı iz.
- Parçacıklar: 480 noktalık havuz; kar tozu / çamur sıçraması / egzoz dumanı; yerçekimi + sönümleme.

## ses.js

- WebAudio: 3 osilatör (testere ×2 + kare) → alçak geçiren süzgeç → motor kazancı; devirle frekans.
- Gürültü tamponları: yol (band geçiren), kar (yüksek geçiren), çamur (alçak geçiren), rüzgâr, egzoz hırıltısı.
- Korna (2 osilatör), vinç vızıltısı, çarpma (sinüs + gürültü), tik sesi.
- `SES.guncelle(durum)` her karede parametreleri yumuşak (`setTargetAtTime`) günceller.

## ag.js — oturum protokolü

Taşıma Java'da; `ag.js` mesajların anlamını yönetir. Tüm mesajlar JSON nesnesi, `t` alanı tür.

| t | yön | içerik |
|---|---|---|
| `merhaba` | Java (TCP el sıkışma) | `n` oyun kimliği, `ad`, `port`, `kod` (versionCode) |
| `katil` | istemci → host | `ad`, `renk`, `l` (lastik: karma/kar/camur/asfalt) |
| `dunya` | host → istemci | `harita`, `mod`, `tohum`, `zaman`, `oyuncular`, `host` |
| `o` | host → herkes | oyuncu listesi |
| `basla` | host → herkes | — (istemci `dunya`daki parametrelerle oyunu başlatır) |
| `d` | herkes → herkes | durum: `p` [x,y,z], `q` quaternion, `h` km/s, `s` direksiyon, `k` kapı, `f` fren, `v` vites |
| `s` | herkes → herkes | sohbet: `m` metin, `ad` (lobide ve oyun içinde, 💬 paneli) |
| `h` | herkes → herkes | korna |
| `b` | herkes → herkes | bitiş süresi (ms) |
| `gitti` | host → herkes | ayrılan oyuncu |
| `ret` | host → istemci | oyun başladıktan sonra katılma reddi |

Host, istemcilerden gelen `d`/`s`/`h`/`b` mesajlarını diğer istemcilere dağıtır; kendi mesajlarını `*` ile herkese yollar.
`oyuncular` kaydı: `{id, ad, renk, lastik}`.

## uygulama.js

- Durum makinesi: `yukleniyor → menu → oyun ⇄ durak → menu`.
- Sohbet: `sohbetKayit` (en son 40), `#sohbet` paneli; lobide de çalışır (`mesajGeldi` `s` türünü `oturum` şartından önce işler).
- Ayarlar: `AYAR.kalite` değişince `kaliteUygula()` → `pencereBoyut()` + `DY.kaliteUygula` + kamera far; duraklat kartından da açılır.
- Oyun döngüsü: `requestAnimationFrame`, dt ≤ 50 ms, 2 fizik alt adımı.
- Kamera: 3 mod (takip / kaput / uzak), hıza göre FOV ve mesafe, çarpmada sarsıntı.
- Giriş: dokunmatik pedallar + sürüklemeli direksiyon + düğmeler; masaüstünde klavye (WASD/oklar/C/H/V/R/Esc).
- HUD: hız, vites, devir çubuğu, kapı/süre/rekor, minimap, oyuncu listesi, bildirimler.
- Güncelleme kapısı: `engelAcik` → geri tuşu kapatamaz; `OR.guncellemeIndir()` tarayıcıyı açar.

## Java ↔ JS köprüsü

JS → Java (`OR.*`): `bilgi()`, `ayarOku/ayarYaz`, `adAyarla`, `odaKur/odaIlan/odaKes/odalar/odaTara`,
`katil(ip, port)`, `gonder(hedef, json)`, `guncellemeDenetle/Indir`, `wifiTarama/wifiBaglan/wifiKes`,
`titret`, `kopyala`.

Java → JS (`window.__or.olay(tür, veri)`): `odaDurum`, `esEklendi`, `esGitti`, `mesaj`, `odalar`,
`wifiDurum`, `wifiListe`, `wifiGrup`, `bilgi`, `guncelleme`.

## Güvenlik / sağlamlık notları

- `usesCleartextTraffic=false`; WebView `file://` erişimi kapalı, arayüz `loadDataWithBaseURL("https://offroad.local/")`.
- `oyun.html` tek dosya olarak `assets/` içindedir; derleme kapıları ham kaynak sızıntısını engeller.
- R8: `MainActivity` ve `Kopru` keep; derleme sonrası dex'te `JavascriptInterface` ve sınıf varlığı denetlenir.
- Güncelleme imzası ECDSA P‑256; `url` yalnız `https://github.com/` ile başlayabilir.
- Çok oyunculu: sürüm kodu farklı cihazlar bağlanamaz (`merhabaKabul`).
