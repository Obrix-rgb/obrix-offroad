/* arac.js — prosedürel SUV görünümü (gövde profili, camlar, tekerler, farlar, ışık çubuğu).
   Fizik verisini (FZ.Arac) THREE nesnesine yansıtır. */
var AR = (function () {
  'use strict';
  var T = window.THREE;
  var A = FZ.ARAC;

  var RENKLER = [
    { ad: 'Kırmızı', renk: 0xb7202a },
    { ad: 'Turuncu', renk: 0xd95b16 },
    { ad: 'Mavi', renk: 0x1d5fa8 },
    { ad: 'Yeşil', renk: 0x2d6a3a },
    { ad: 'Beyaz', renk: 0xdfe4ea },
    { ad: 'Siyah', renk: 0x15171c },
    { ad: 'Sarı', renk: 0xd9a51b }
  ];

  var GOVDE_GENISLIK = 1.60;   // ekstrüzyon genişliği (bevel ile ~1,74)
  var GOVDE_BEVEL = 0.07;

  // (z, y) noktaları — gövde yandan görünüş; tekerlek boşlukları profile oyulmuştur.
  // Sıra: arka tampondan yukarı → tavan → kaput → ön yüz → alt → ön teker boşluğu → orta → arka teker boşluğu.
  var PROFIL = [
    [-2.28, -0.50], [-2.31, -0.08], [-2.26, 0.24], [-1.98, 0.72], [-1.74, 1.06], [-1.52, 1.13],
    [0.18, 1.15], [0.52, 1.10], [1.02, 0.62], [1.55, 0.56], [2.06, 0.50], [2.28, 0.36],
    [2.32, 0.10], [2.31, -0.20], [2.20, -0.48], [1.95, -0.56],
    // ön teker boşluğu (z 1.92 → 0.84)
    [1.92, -0.54], [1.93, -0.28], [1.84, -0.02], [1.64, 0.10], [1.38, 0.14], [1.12, 0.10],
    [0.92, -0.02], [0.84, -0.28], [0.85, -0.54],
    // orta alt
    [-0.85, -0.54],
    // arka teker boşluğu (z -0.84 → -1.92)
    [-0.84, -0.28], [-0.92, -0.02], [-1.12, 0.10], [-1.38, 0.14], [-1.64, 0.10],
    [-1.84, -0.02], [-1.93, -0.28], [-1.92, -0.54],
    // arka tampon altı
    [-2.16, -0.54]
  ];

  // ---- ortak malzemeler (bir kez)
  var MALZ = null;
  function malzemeler() {
    if (MALZ) return MALZ;
    var lastik = new T.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.96, metalness: 0.0, map: lastikDokusu() });
    var jant = new T.MeshStandardMaterial({ color: 0xb9c0c9, roughness: 0.30, metalness: 0.9, envMapIntensity: 1.3 });
    var siyah = new T.MeshStandardMaterial({ color: 0x17191d, roughness: 0.74, metalness: 0.18 });
    var krom = new T.MeshStandardMaterial({ color: 0xd4dae2, roughness: 0.18, metalness: 0.95, envMapIntensity: 1.5 });
    var cam = new T.MeshStandardMaterial({ color: 0x0e1926, roughness: 0.04, metalness: 0.95, envMapIntensity: 1.9 });
    var far = new T.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xfff1c2, emissiveIntensity: 1.3, roughness: 0.3 });
    var stop = new T.MeshStandardMaterial({ color: 0x5a0d0d, emissive: 0xff2d1e, emissiveIntensity: 0.5, roughness: 0.4 });
    var sinyal = new T.MeshStandardMaterial({ color: 0x7a3a08, emissive: 0xff9a1f, emissiveIntensity: 0.9, roughness: 0.4 });
    MALZ = { lastik: lastik, jant: jant, siyah: siyah, krom: krom, cam: cam, far: far, stop: stop, sinyal: sinyal };
    return MALZ;
  }

  function plakaDokusu() {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 32;
    var g = c.getContext('2d');
    g.fillStyle = '#e9eef5'; g.fillRect(0, 0, 128, 32);
    g.fillStyle = '#1b3a8a'; g.fillRect(0, 0, 12, 32);
    g.fillStyle = '#101418';
    g.font = 'bold 20px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('OBX 06', 70, 17);
    var t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  function lastikDokusu() {
    var c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    var g = c.getContext('2d');
    g.fillStyle = '#0b0c0e';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#1c1e22';
    for (var i = -64; i < 64; i += 16) {
      g.beginPath();
      g.moveTo(i, 0); g.lineTo(i + 8, 0); g.lineTo(i + 8 + 40, 64); g.lineTo(i + 40, 64);
      g.closePath(); g.fill();
    }
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(10, 1);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  function govdeGeometrisi() {
    var s = new T.Shape();
    s.moveTo(PROFIL[0][0], PROFIL[0][1]);
    for (var i = 1; i < PROFIL.length; i++) s.lineTo(PROFIL[i][0], PROFIL[i][1]);
    s.closePath();
    var geo = new T.ExtrudeGeometry(s, {
      depth: GOVDE_GENISLIK, steps: 1, bevelEnabled: true,
      bevelThickness: GOVDE_BEVEL, bevelSize: GOVDE_BEVEL, bevelSegments: 3, curveSegments: 4
    });
    geo.rotateY(-Math.PI / 2);      // profil x → dünya z; kalınlık → x
    geo.translate(GOVDE_GENISLIK / 2, 0, 0);   // x ekseninde ortala
    // üst kısmı daralt (tumblehome) → kutu görünümü kırılır
    var pos = geo.attributes.position;
    for (var v = 0; v < pos.count; v++) {
      var y = pos.getY(v);
      if (y > 0.42) {
        var k = 1 - 0.22 * Math.min(1, (y - 0.42) / 0.73);
        pos.setX(v, pos.getX(v) * k);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  function kutu(w, h, d) { return new T.BoxGeometry(w, h, d); }

  // ---- yer gölgesi (kontak blob) dokusu: yumuşak koyu elips
  var BLOB = null;
  function blobDokusu() {
    if (BLOB) return BLOB;
    var c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    grd.addColorStop(0, 'rgba(0,0,0,0.85)');
    grd.addColorStop(0.55, 'rgba(0,0,0,0.45)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    BLOB = new T.CanvasTexture(c);
    return BLOB;
  }

  function tekerYap(m) {
    var grup = new T.Group();
    var don = new T.Group();
    grup.add(don);

    var lastikGeo = new T.CylinderGeometry(A.tekerR, A.tekerR, 0.32, 22, 1);
    lastikGeo.rotateZ(Math.PI / 2);
    var lastik = new T.Mesh(lastikGeo, m.lastik);
    lastik.castShadow = true;
    don.add(lastik);

    // jant diski (çift taraf)
    var jantGeo = new T.CylinderGeometry(0.255, 0.255, 0.335, 16, 1);
    jantGeo.rotateZ(Math.PI / 2);
    don.add(new T.Mesh(jantGeo, m.jant));
    // göbek
    var gobekGeo = new T.CylinderGeometry(0.075, 0.075, 0.36, 10);
    gobekGeo.rotateZ(Math.PI / 2);
    don.add(new T.Mesh(gobekGeo, m.siyah));
    // 5 kollu jant yüzü (her iki yan)
    for (var side = -1; side <= 1; side += 2) {
      for (var k = 0; k < 5; k++) {
        var ang = k * Math.PI * 2 / 5;
        var kol = new T.Mesh(kutu(0.035, 0.22, 0.07), m.jant);
        kol.position.set(side * 0.17, Math.cos(ang) * 0.12, Math.sin(ang) * 0.12);
        kol.rotation.x = ang;
        don.add(kol);
      }
      // jant dış dudağı + lastik omzu (yuvarlak görünüm)
      var dudak = new T.Mesh(new T.TorusGeometry(0.252, 0.020, 6, 20), m.jant);
      dudak.position.x = side * 0.166;
      dudak.rotation.y = Math.PI / 2;
      don.add(dudak);
      var omuz = new T.Mesh(new T.TorusGeometry(0.355, 0.058, 6, 20), m.lastik);
      omuz.position.x = side * 0.145;
      omuz.rotation.y = Math.PI / 2;
      don.add(omuz);
    }
    return { grup: grup, don: don };
  }

  function aracGorsel(sahne, renkIndeks, benimMi) {
    var m = malzemeler();
    var renk = RENKLER[((renkIndeks || 0) % RENKLER.length + RENKLER.length) % RENKLER.length].renk;

    var grup = new T.Group();           // fizik konumu/yönelimi
    var govde = new T.Group();          // gövde parçaları
    grup.add(govde);

    // fırın boya: temiz kaplama (clearcoat) ile parlak
    var boya = new T.MeshPhysicalMaterial({
      color: renk, metalness: 0.55, roughness: 0.34,
      clearcoat: 1.0, clearcoatRoughness: 0.12, envMapIntensity: 1.35
    });
    var koyuBoya = new T.MeshStandardMaterial({ color: new T.Color(renk).multiplyScalar(0.42), metalness: 0.3, roughness: 0.55 });

    // --- ana gövde (teker boşlukları birlikte)
    var ana = new T.Mesh(govdeGeometrisi(), boya);
    ana.castShadow = true; ana.receiveShadow = true;
    govde.add(ana);

    // --- alt koruma, marşpiyel, tamponlar
    var alt = new T.Mesh(kutu(1.44, 0.10, 3.50), m.siyah);
    alt.position.set(0, -0.585, 0);
    govde.add(alt);
    for (var s = -1; s <= 1; s += 2) {
      var etek = new T.Mesh(kutu(0.09, 0.10, 2.30), m.siyah);
      etek.position.set(s * 0.90, -0.50, 0);
      etek.castShadow = true;
      govde.add(etek);
    }
    var onTampon = new T.Mesh(kutu(1.82, 0.26, 0.30), m.siyah);
    onTampon.position.set(0, -0.40, 2.25);
    onTampon.castShadow = true;
    govde.add(onTampon);
    var altKoruma = new T.Mesh(kutu(0.92, 0.05, 0.55), m.krom);
    altKoruma.position.set(0, -0.575, 2.00);
    govde.add(altKoruma);
    var arkaTampon = new T.Mesh(kutu(1.82, 0.26, 0.26), m.siyah);
    arkaTampon.position.set(0, -0.40, -2.26);
    arkaTampon.castShadow = true;
    govde.add(arkaTampon);

    // --- ızgara + farlar + stoplar
    var izgara = new T.Mesh(kutu(0.98, 0.24, 0.06), m.siyah);
    izgara.position.set(0, 0.05, 2.40);
    govde.add(izgara);
    for (var cs = -1; cs <= 1; cs++) {
      var serit = new T.Mesh(kutu(0.86, 0.025, 0.07), m.krom);
      serit.position.set(0, 0.05 + cs * 0.065, 2.41);
      govde.add(serit);
    }

    var farlar = [];
    for (var f = -1; f <= 1; f += 2) {
      var farGeo = new T.CylinderGeometry(0.14, 0.14, 0.07, 16);
      farGeo.rotateX(Math.PI / 2);
      var far = new T.Mesh(farGeo, m.far);
      far.position.set(f * 0.60, 0.15, 2.40);
      govde.add(far);
      var halka = new T.Mesh(new T.TorusGeometry(0.145, 0.022, 6, 18), m.siyah);
      halka.position.set(f * 0.60, 0.15, 2.41);
      govde.add(halka);
      farlar.push(far);
    }
    var stopMat0 = m.stop.clone();
    var stoplar = [];
    for (var st = -1; st <= 1; st += 2) {
      var stop = new T.Mesh(kutu(0.26, 0.30, 0.05), stopMat0);
      stop.position.set(st * 0.69, 0.20, -2.35);
      govde.add(stop);
      stoplar.push(stop);
    }
    var stopUst = new T.Mesh(kutu(0.9, 0.05, 0.04), stopMat0);
    stopUst.position.set(0, 1.00, -1.80);
    stopUst.rotation.x = 0.6;
    govde.add(stopUst);

    // --- camlar (koyu, parlak) — gövde eğimine oturur
    function cam(w, h, x, y, z, rotX, rotZ) {
      var c = new T.Mesh(kutu(w, h, 0.03), m.cam);
      c.position.set(x, y, z);
      if (rotX) c.rotation.x = rotX;
      if (rotZ) c.rotation.z = rotZ;
      govde.add(c);
      return c;
    }
    cam(1.36, 0.68, 0, 0.87, 0.78, -0.80);      // ön cam (üstü arkaya yatar)
    cam(1.36, 0.90, 0, 0.66, -2.01, 0.56);      // arka cam (üstü öne yatar)
    // yan cam kuşağı: tek parça koyu cam + boya renginde B/C sütunları
    for (var yan = -1; yan <= 1; yan += 2) {
      var yc = new T.Mesh(kutu(0.03, 0.42, 1.80), m.cam);
      yc.position.set(yan * 0.775, 0.80, -0.45);
      yc.rotation.z = yan * 0.256;
      govde.add(yc);
      for (var pi = 0; pi < 2; pi++) {
        var pz = pi === 0 ? 0.02 : -0.88;
        var sutun = new T.Mesh(kutu(0.055, 0.46, 0.12), boya);
        sutun.position.set(yan * 0.80, 0.80, pz);
        sutun.rotation.z = yan * 0.256;
        govde.add(sutun);
      }
    }

    // --- çamurluk kaşları (teker üstü, kavis)
    for (var wx = -1; wx <= 1; wx += 2) {
      for (var wz = -1; wz <= 1; wz += 2) {
        var kas = new T.Mesh(new T.TorusGeometry(0.54, 0.085, 6, 18, Math.PI), m.siyah);
        kas.rotation.y = Math.PI / 2;
        kas.position.set(wx * 0.885, -0.44, wz * 1.38);
        kas.castShadow = true;
        govde.add(kas);
      }
    }

    // --- tavan rafı + ışık çubuğu
    for (var r1 = -1; r1 <= 1; r1 += 2) {
      var ray = new T.Mesh(kutu(0.05, 0.05, 1.70), m.siyah);
      ray.position.set(r1 * 0.56, 1.175, -0.65);
      govde.add(ray);
    }
    for (var cb = 0; cb < 3; cb++) {
      var capraz = new T.Mesh(kutu(1.16, 0.04, 0.06), m.siyah);
      capraz.position.set(0, 1.17, 0.08 - cb * 0.68);
      govde.add(capraz);
    }
    var cubuk = new T.Mesh(kutu(1.18, 0.10, 0.10), m.siyah);
    cubuk.position.set(0, 1.205, 0.06);
    govde.add(cubuk);
    for (var lc = -3; lc <= 3; lc++) {
      var ledGeo = new T.CylinderGeometry(0.045, 0.045, 0.04, 8);
      ledGeo.rotateX(Math.PI / 2);
      var led = new T.Mesh(ledGeo, m.far);
      led.position.set(lc * 0.15, 1.205, 0.12);
      govde.add(led);
    }

    // --- ayna + kapı kolları + snorkel + yedek lastik + egzoz
    for (var a1 = -1; a1 <= 1; a1 += 2) {
      var ayna = new T.Mesh(kutu(0.16, 0.10, 0.07), m.siyah);
      ayna.position.set(a1 * 0.985, 0.64, 0.80);
      govde.add(ayna);
      var aynaKol = new T.Mesh(kutu(0.16, 0.035, 0.04), m.siyah);
      aynaKol.position.set(a1 * 0.88, 0.62, 0.80);
      govde.add(aynaKol);
      var kulp = new T.Mesh(kutu(0.025, 0.035, 0.16), m.siyah);
      kulp.position.set(a1 * 0.885, 0.42, 0.10);
      govde.add(kulp);
      var kulp2 = new T.Mesh(kutu(0.025, 0.035, 0.16), m.siyah);
      kulp2.position.set(a1 * 0.885, 0.42, -0.70);
      govde.add(kulp2);
    }
    var snorkel = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 1.0, 8), m.siyah);
    snorkel.position.set(0.79, 0.66, 0.98);
    snorkel.rotation.x = -0.10;
    govde.add(snorkel);
    var yedek = new T.Mesh(new T.TorusGeometry(0.30, 0.125, 8, 18), m.lastik);
    yedek.position.set(0, 0.44, -2.30);
    govde.add(yedek);
    var yedekGo = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.16, 12), m.jant);
    yedekGo.rotation.x = Math.PI / 2;
    yedekGo.position.set(0, 0.44, -2.30);
    govde.add(yedekGo);
    var egzoz = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.28, 8), m.krom);
    egzoz.rotation.x = Math.PI / 2;
    egzoz.position.set(-0.55, -0.54, -2.30);
    govde.add(egzoz);

    // kaput kabartması
    var kaburga = new T.Mesh(kutu(0.60, 0.05, 0.70), boya);
    kaburga.position.set(0, 0.645, 1.55);
    kaburga.rotation.x = 0.10;
    govde.add(kaburga);

    // --- 1.3.0 detayları: gündüz farı, ayna sinyali, çamurluk önlüğü, kapı dikişi, koruma borusu, plakalar
    for (var d1 = -1; d1 <= 1; d1 += 2) {
      var drl = new T.Mesh(kutu(0.26, 0.032, 0.025), m.far);
      drl.position.set(d1 * 0.60, 0.005, 2.415);
      govde.add(drl);
      var msinyal = new T.Mesh(kutu(0.018, 0.022, 0.09), m.sinyal);
      msinyal.position.set(d1 * 1.035, 0.645, 0.80);
      govde.add(msinyal);
      var onluk1 = new T.Mesh(kutu(0.30, 0.26, 0.03), m.siyah);
      onluk1.position.set(d1 * 0.84, -0.56, 0.905);
      govde.add(onluk1);
      var onluk2 = new T.Mesh(kutu(0.30, 0.26, 0.03), m.siyah);
      onluk2.position.set(d1 * 0.84, -0.56, -1.845);
      govde.add(onluk2);
      var dik1 = new T.Mesh(kutu(0.012, 0.52, 0.02), koyuBoya);
      dik1.position.set(d1 * 0.872, 0.30, 0.52);
      govde.add(dik1);
      var dik2 = new T.Mesh(kutu(0.012, 0.52, 0.02), koyuBoya);
      dik2.position.set(d1 * 0.872, 0.30, -0.42);
      govde.add(dik2);
    }
    // ön koruma borusu (bull bar)
    for (var bb = -1; bb <= 1; bb += 2) {
      var dikme = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.44, 8), m.krom);
      dikme.position.set(bb * 0.42, -0.10, 2.44);
      govde.add(dikme);
    }
    var boruUst = new T.Mesh(kutu(1.0, 0.06, 0.06), m.krom);
    boruUst.position.set(0, 0.13, 2.455);
    govde.add(boruUst);
    // kaput havalandırmaları
    for (var hv = -1; hv <= 1; hv += 2) {
      var hava = new T.Mesh(kutu(0.24, 0.015, 0.12), m.siyah);
      hava.position.set(hv * 0.30, 0.605, 1.48);
      hava.rotation.x = 0.06;
      govde.add(hava);
    }
    // yakıt kapağı + anten
    var kapak = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.02, 14), m.krom);
    kapak.rotation.z = Math.PI / 2;
    kapak.position.set(0.868, 0.30, -1.55);
    govde.add(kapak);
    var anten = new T.Mesh(new T.CylinderGeometry(0.008, 0.012, 0.75, 5), m.siyah);
    anten.position.set(-0.60, 1.50, -1.35);
    anten.rotation.x = -0.18;
    govde.add(anten);
    // plakalar (ön/arka) — iki ayrı yüz, arkada yazı ters dönmesin
    var plakaMat = new T.MeshStandardMaterial({ map: plakaDokusu(), roughness: 0.6 });
    var plakaOn = new T.Mesh(new T.PlaneGeometry(0.42, 0.105), plakaMat);
    plakaOn.position.set(0, -0.30, 2.416);
    govde.add(plakaOn);
    var plakaArka = new T.Mesh(new T.PlaneGeometry(0.42, 0.105), plakaMat);
    plakaArka.position.set(0, -0.27, -2.404);
    plakaArka.rotation.y = Math.PI;
    govde.add(plakaArka);

    // --- tekerler
    var tekerler = [];
    for (var i = 0; i < 4; i++) {
      var t = tekerYap(m);
      t.grup.position.set((i % 2 === 0 ? 1 : -1) * A.izYari, -0.424, (i < 2 ? 1 : -1) * A.izUzunluk);
      grup.add(t.grup);
      tekerler.push(t);
    }

    // --- farlar (yalnız kendi aracımızda gerçek ışık; diğerlerinde görsel ampul)
    var isiklar = [];
    if (benimMi) {
      for (var sl = -1; sl <= 1; sl += 2) {
        var spot = new T.SpotLight(0xfff2d2, 260, 95, 0.6, 0.55, 2);
        spot.position.set(sl * 0.60, 0.15, 2.38);
        var hedef = new T.Object3D();
        hedef.position.set(sl * 0.60, -1.0, 18);
        govde.add(hedef);
        spot.target = hedef;
        govde.add(spot);
        isiklar.push(spot);
      }
    }

    // --- yer gölgesi (kontak blob): araç gövdesiyle birlikte eğilir, teker tabanında
    var blob = new T.Mesh(new T.PlaneGeometry(2.9, 5.6), new T.MeshBasicMaterial({
      map: blobDokusu(), transparent: true, opacity: 0.55, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
    }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = -0.835;
    blob.renderOrder = 1;
    grup.add(blob);

    grup.position.set(0, 0, 0);
    if (sahne) sahne.add(grup);

    return {
      grup: grup, govde: govde, tekerler: tekerler, farlar: farlar, stoplar: stoplar,
      stopMat: stopMat0, boya: boya, isiklar: isiklar, teker: [],
      izSon: [null, null, null, null], egzozSayac: 0
    };
  }

  /** Fizik → görsel. */
  function guncelle(g, a, dt) {
    g.grup.position.set(a.x, a.y, a.z);
    g.grup.quaternion.set(a.q[0], a.q[1], a.q[2], a.q[3]);
    for (var i = 0; i < 4; i++) {
      var t = a.teker[i], tg = g.tekerler[i];
      // süspansiyon: teker merkezi = bağlantı - (s0 - sıkışma)
      tg.grup.position.y = A.baglantiY - (A.s0 - t.sik);
      tg.grup.rotation.y = t.on ? a.direksiyonAci : 0;
      tg.don.rotation.x = t.don;
    }
    // stop lambası
    g.stopMat.emissiveIntensity = a.frenIsik ? 3.0 : 0.7;
  }

  function yok(g) {
    try {
      if (g.grup.parent) g.grup.parent.remove(g.grup);
      g.grup.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
      });
    } catch (e) { }
  }

  return { RENKLER: RENKLER, aracGorsel: aracGorsel, guncelle: guncelle, yok: yok };
})();
