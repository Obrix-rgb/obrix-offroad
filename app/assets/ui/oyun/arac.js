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

  // ---- ortak malzemeler (bir kez)
  var MALZ = null;
  function malzemeler() {
    if (MALZ) return MALZ;
    var lastik = new T.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.96, metalness: 0.0, map: lastikDokusu() });
    var jant = new T.MeshStandardMaterial({ color: 0xb9c0c9, roughness: 0.32, metalness: 0.85 });
    var siyah = new T.MeshStandardMaterial({ color: 0x17191d, roughness: 0.82, metalness: 0.15 });
    var krom = new T.MeshStandardMaterial({ color: 0xd4dae2, roughness: 0.22, metalness: 0.95 });
    var cam = new T.MeshStandardMaterial({ color: 0x0c141e, roughness: 0.08, metalness: 0.9 });
    var far = new T.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xfff1c2, emissiveIntensity: 1.3, roughness: 0.3 });
    var stop = new T.MeshStandardMaterial({ color: 0x5a0d0d, emissive: 0xff2d1e, emissiveIntensity: 0.5, roughness: 0.4 });
    MALZ = { lastik: lastik, jant: jant, siyah: siyah, krom: krom, cam: cam, far: far, stop: stop };
    return MALZ;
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

  // ---- gövde profili (z, y) — SUV
  var PROFIL = [
    [-2.16, -0.54], [-2.24, -0.10], [-2.20, 0.14], [-1.70, 0.92],
    [0.16, 1.00], [0.72, 0.92], [1.14, 0.30], [2.06, 0.20],
    [2.24, -0.02], [2.20, -0.48], [1.40, -0.60], [-1.40, -0.60]
  ];

  function govdeProfili() {
    var s = new T.Shape();
    s.moveTo(PROFIL[0][0], PROFIL[0][1]);
    for (var i = 1; i < PROFIL.length; i++) s.lineTo(PROFIL[i][0], PROFIL[i][1]);
    s.closePath();
    var geo = new T.ExtrudeGeometry(s, {
      depth: 1.70, steps: 1, bevelEnabled: true,
      bevelThickness: 0.075, bevelSize: 0.075, bevelSegments: 2, curveSegments: 2
    });
    geo.rotateY(-Math.PI / 2);      // profil x → dünya z; kalınlık → x
    geo.translate(0.85, 0, 0);      // x ekseninde ortala
    geo.computeVertexNormals();
    return geo;
  }

  function kutu(w, h, d) { return new T.BoxGeometry(w, h, d); }

  function tekerYap(m, onMu) {
    var grup = new T.Group();
    var don = new T.Group();
    grup.add(don);

    var lastikMal = m.lastik;
    var lastikGeo = new T.CylinderGeometry(A.tekerR, A.tekerR, 0.30, 20, 1);
    lastikGeo.rotateZ(Math.PI / 2);
    var lastik = new T.Mesh(lastikGeo, lastikMal);
    lastik.castShadow = true;
    don.add(lastik);

    // jant diski (çift taraf)
    var jantGeo = new T.CylinderGeometry(0.255, 0.255, 0.315, 14, 1);
    jantGeo.rotateZ(Math.PI / 2);
    var jant = new T.Mesh(jantGeo, m.jant);
    don.add(jant);
    // göbek
    var gobek = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.34, 10), m.siyah);
    gobek.geometry.rotateZ(Math.PI / 2);
    don.add(gobek);
    // 5 kollu jant yüzü (her iki yan)
    for (var side = -1; side <= 1; side += 2) {
      for (var k = 0; k < 5; k++) {
        var ang = k * Math.PI * 2 / 5;
        var kol = new T.Mesh(kutu(0.035, 0.22, 0.07), m.jant);
        kol.position.set(side * 0.165, Math.cos(ang) * 0.12, Math.sin(ang) * 0.12);
        kol.rotation.x = ang;
        don.add(kol);
      }
    }
    return { grup: grup, don: don };
  }

  function aracGorsel(sahne, renkIndeks, benimMi) {
    var m = malzemeler();
    var renk = RENKLER[((renkIndeks || 0) % RENKLER.length + RENKLER.length) % RENKLER.length].renk;

    var grup = new T.Group();           // fizik konumu/yönelimi
    var govde = new T.Group();          // gövde parçaları
    grup.add(govde);

    var boya = new T.MeshStandardMaterial({ color: renk, metalness: 0.72, roughness: 0.3 });

    // --- ana gövde
    var ana = new T.Mesh(govdeProfili(), boya);
    ana.castShadow = true; ana.receiveShadow = true;
    govde.add(ana);

    // --- alt gövde / tamponlar / etek
    var alt = new T.Mesh(kutu(1.78, 0.20, 3.6), m.siyah);
    alt.position.set(0, -0.52, 0);
    govde.add(alt);
    var onTampon = new T.Mesh(kutu(1.84, 0.24, 0.24), m.siyah);
    onTampon.position.set(0, -0.40, 2.20);
    govde.add(onTampon);
    var arkaTampon = new T.Mesh(kutu(1.84, 0.24, 0.22), m.siyah);
    arkaTampon.position.set(0, -0.40, -2.22);
    govde.add(arkaTampon);
    for (var s = -1; s <= 1; s += 2) {
      var etek = new T.Mesh(kutu(0.07, 0.14, 2.5), m.siyah);
      etek.position.set(s * 0.945, -0.47, 0);
      govde.add(etek);
    }

    // --- ızgara + farlar + stoplar
    var izgara = new T.Mesh(kutu(0.92, 0.20, 0.06), m.siyah);
    izgara.position.set(0, 0.02, 2.245);
    govde.add(izgara);
    var izgaraSerit = new T.Mesh(kutu(0.80, 0.03, 0.07), m.krom);
    izgaraSerit.position.set(0, 0.02, 2.25);
    govde.add(izgaraSerit);

    var farlar = [];
    for (var f = -1; f <= 1; f += 2) {
      var farGeo = new T.CylinderGeometry(0.135, 0.135, 0.07, 14);
      farGeo.rotateX(Math.PI / 2);
      var far = new T.Mesh(farGeo, m.far);
      far.position.set(f * 0.63, 0.06, 2.235);
      govde.add(far);
      var halka = new T.Mesh(new T.TorusGeometry(0.14, 0.022, 6, 16), m.siyah);
      halka.position.set(f * 0.63, 0.06, 2.24);
      govde.add(halka);
      farlar.push(far);
    }
    var stopMat0 = m.stop.clone();
    var stoplar = [];
    for (var st = -1; st <= 1; st += 2) {
      var stop = new T.Mesh(kutu(0.32, 0.17, 0.05), stopMat0);
      stop.position.set(st * 0.70, 0.08, -2.225);
      govde.add(stop);
      stoplar.push(stop);
    }

    // --- camlar
    function cam(w, h, x, y, z, rotX) {
      var c = new T.Mesh(kutu(w, h, 0.025), m.cam);
      c.position.set(x, y, z);
      if (rotX) c.rotation.x = rotX;
      govde.add(c);
      return c;
    }
    // ön cam
    cam(1.44, 0.80, 0, 0.625, 0.935, -0.63);
    // arka cam
    cam(1.40, 0.90, 0, 0.55, -1.885, 0.52);
    // yan camlar
    for (var yan = -1; yan <= 1; yan += 2) {
      cam(0.022, 0.63, yan * 0.928, 0.56, 0.46, 0);
      cam(0.022, 0.63, yan * 0.928, 0.58, -0.66, 0);
      // B sütunu (siyah dikey çıta)
      var sutun = new T.Mesh(kutu(0.03, 0.66, 0.09), m.siyah);
      sutun.position.set(yan * 0.932, 0.57, -0.12);
      govde.add(sutun);
    }

    // --- çamurluk kaşları (teker üstü)
    for (var wx = -1; wx <= 1; wx += 2) {
      for (var wz = -1; wz <= 1; wz += 2) {
        var kas = new T.Mesh(new T.TorusGeometry(0.54, 0.07, 6, 14, Math.PI), m.siyah);
        kas.rotation.y = Math.PI / 2;
        kas.position.set(wx * 0.905, -0.44, wz * 1.38);
        govde.add(kas);
      }
    }

    // --- tavan rafı + ışık çubuğu
    for (var r1 = -1; r1 <= 1; r1 += 2) {
      var ray = new T.Mesh(kutu(0.05, 0.05, 2.0), m.siyah);
      ray.position.set(r1 * 0.62, 1.045, -0.55);
      govde.add(ray);
    }
    for (var cb = 0; cb < 3; cb++) {
      var capraz = new T.Mesh(kutu(1.28, 0.04, 0.06), m.siyah);
      capraz.position.set(0, 1.04, 0.25 - cb * 0.75);
      govde.add(capraz);
    }
    var cubuk = new T.Mesh(kutu(1.20, 0.10, 0.10), m.siyah);
    cubuk.position.set(0, 1.09, 0.38);
    govde.add(cubuk);
    for (var lc = -1.5; lc <= 1.5; lc++) {
      var led = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.04, 8), m.far);
      led.geometry.rotateX(Math.PI / 2);
      led.position.set(lc * 0.34, 1.09, 0.44);
      govde.add(led);
    }

    // --- ayna + kapı kolları + snorkel + yedek lastik + egzoz
    for (var a1 = -1; a1 <= 1; a1 += 2) {
      var ayna = new T.Mesh(kutu(0.17, 0.11, 0.07), m.siyah);
      ayna.position.set(a1 * 1.02, 0.46, 0.86);
      govde.add(ayna);
    }
    var snorkel = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 1.05, 8), m.siyah);
    snorkel.position.set(0.84, 0.52, 0.86);
    snorkel.rotation.x = -0.10;
    govde.add(snorkel);
    var yedek = new T.Mesh(new T.TorusGeometry(0.28, 0.13, 8, 16), m.lastik);
    yedek.position.set(0, 0.42, -2.34);
    govde.add(yedek);
    var yedekGo = new T.Mesh(new T.CylinderGeometry(0.20, 0.20, 0.16, 12), m.jant);
    yedekGo.rotation.x = Math.PI / 2;
    yedekGo.position.set(0, 0.42, -2.34);
    govde.add(yedekGo);
    var egzoz = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 0.30, 8), m.krom);
    egzoz.rotation.x = Math.PI / 2;
    egzoz.position.set(-0.55, -0.50, -2.26);
    govde.add(egzoz);

    // kaput kabartması
    var kaburga = new T.Mesh(kutu(0.7, 0.05, 0.8), boya);
    kaburga.position.set(0, 0.34, 1.55);
    kaburga.rotation.x = 0.10;
    govde.add(kaburga);

    // --- tekerler
    var tekerler = [];
    for (var i = 0; i < 4; i++) {
      var t = tekerYap(m, i < 2);
      t.grup.position.set((i % 2 === 0 ? 1 : -1) * A.izYari, -0.424, (i < 2 ? 1 : -1) * A.izUzunluk);
      grup.add(t.grup);
      tekerler.push(t);
    }

    // --- farlar (yalnız kendi aracımızda gerçek ışık; diğerlerinde görsel ampul)
    var isiklar = [];
    if (benimMi) {
      for (var sl = -1; sl <= 1; sl += 2) {
        var spot = new T.SpotLight(0xfff2d2, 260, 90, 0.6, 0.55, 2);
        spot.position.set(sl * 0.63, 0.08, 2.25);
        var hedef = new T.Object3D();
        hedef.position.set(sl * 0.63, -1.2, 16);
        govde.add(hedef);
        spot.target = hedef;
        govde.add(spot);
        isiklar.push(spot);
      }
    }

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
    g.stopMat.emissiveIntensity = a.frenIsik ? 2.8 : 0.55;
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
