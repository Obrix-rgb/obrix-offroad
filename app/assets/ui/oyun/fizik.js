/* fizik.js — saf matematik: arazi üretimi (kar / çamur / şehir) + araç fiziği.
   THREE'ye bağımlı DEĞİLDİR; node ile test edilir (tools/test_fizik.js). */
(function (kok) {
  'use strict';

  // ============================================================ sabitler
  var YUZEY = {
    ASFALT: 0, KAR: 1, CAMUR: 2, SU: 3, TOPRAK: 4, CIMEN: 5, KALDIRIM: 6, KAR_YOL: 7
  };

  // ad, tutunma μ, yuvarlanma katsayısı, temel renk [r,g,b] 0..1, iz türü (0 yok, 1 kar, 2 çamur, 3 su)
  var YUZEYLER = [
    { ad: 'asfalt', mu: 1.00, yuv: 0.013, renk: [0.155, 0.16, 0.18], iz: 0 },
    { ad: 'kar', mu: 0.50, yuv: 0.040, renk: [0.84, 0.88, 0.94], iz: 1 },
    { ad: 'camur', mu: 0.34, yuv: 0.080, renk: [0.26, 0.18, 0.11], iz: 2 },
    { ad: 'su', mu: 0.18, yuv: 0.160, renk: [0.19, 0.15, 0.10], iz: 3 },
    { ad: 'toprak', mu: 0.72, yuv: 0.032, renk: [0.36, 0.29, 0.20], iz: 2 },
    { ad: 'cimen', mu: 0.80, yuv: 0.028, renk: [0.28, 0.37, 0.19], iz: 2 },
    { ad: 'kaldirim', mu: 0.92, yuv: 0.016, renk: [0.44, 0.45, 0.47], iz: 0 },
    { ad: 'kar_yol', mu: 0.60, yuv: 0.022, renk: [0.74, 0.79, 0.87], iz: 1 }
  ];

  // Lastik türleri: yüzey sırasına göre μ çarpanı (YUZEYLER: asfalt, kar, camur, su, toprak, cimen, kaldirim, kar_yol)
  var LASTIKLER = {
    karma:  { ad: 'Karma',  kat: [1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00] },
    kar:    { ad: 'Kar',    kat: [0.92, 1.36, 0.90, 0.85, 0.95, 0.92, 0.90, 1.30] },
    camur:  { ad: 'Çamur',  kat: [0.86, 0.94, 1.45, 1.30, 1.24, 1.14, 0.86, 1.00] },
    asfalt: { ad: 'Asfalt', kat: [1.16, 0.56, 0.60, 0.50, 0.80, 0.85, 1.10, 0.70] }
  };

  var ARAC = {
    kutle: 1800,
    Ix: 760, Iy: 2700, Iz: 760,     // gövde eksenlerinde eylemsizlik (sağ, yukarı, ileri)
    izYari: 0.84, izUzunluk: 1.38,  // teker merkezleri (x = ±0.84, z = ±1.38)
    tekerR: 0.42,
    baglantiY: -0.18,               // teker bağlantı noktası (gövde merkezine göre)
    yayK: 46000, yayC: 4200,
    s0: 0.34, maxSik: 0.22, maxSalinim: 0.15,
    vitesOran: [0, 3.55, 2.12, 1.42, 1.02, 0.80],
    sonDisli: 3.85,
    motorTork: 430,
    geriOran: 3.2,
    govdeR: 1.25                    // çarpışma yarıçapı
  };

  // ============================================================ rastgele / gürültü (tamsayı hash → her cihazda aynı)
  function karistir(ix, iz, tohum) {
    var h = Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(tohum | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = h ^ (h >>> 16);
    return (h >>> 0) / 4294967296;
  }

  function degerGurultu(x, z, tohum) {
    var ix = Math.floor(x), iz = Math.floor(z);
    var fx = x - ix, fz = z - iz;
    var u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    var a = karistir(ix, iz, tohum), b = karistir(ix + 1, iz, tohum);
    var c = karistir(ix, iz + 1, tohum), d = karistir(ix + 1, iz + 1, tohum);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function fbm(x, z, tohum, oktav) {
    oktav = oktav || 4;
    var t = 0, g = 0.5, f = 1, n = 0;
    for (var i = 0; i < oktav; i++) {
      t += degerGurultu(x * f, z * f, tohum + i * 131) * g;
      n += g; g *= 0.5; f *= 2;
    }
    return t / n;
  }

  function aki(tohum) {
    var s = (tohum | 0) >>> 0;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function kis(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function duzKes(a, b, x) { var t = kis((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // ============================================================ quaternion yardımcıları
  function qdondur(q, x, y, z) {
    var qx = q[0], qy = q[1], qz = q[2], qw = q[3];
    var tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    return [x + qw * tx + (qy * tz - qz * ty), y + qw * ty + (qz * tx - qx * tz), z + qw * tz + (qx * ty - qy * tx)];
  }

  function qTersDondur(q, x, y, z) {
    var qx = -q[0], qy = -q[1], qz = -q[2], qw = q[3];
    var tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    return [x + qw * tx + (qy * tz - qz * ty), y + qw * ty + (qz * tx - qx * tz), z + qw * tz + (qx * ty - qy * tx)];
  }

  function qYaw(aci) {
    return [0, Math.sin(aci / 2), 0, Math.cos(aci / 2)];
  }

  // ============================================================ yol eğrisi
  function catmull(noktalar, adimSayisi) {
    var out = [], n = noktalar.length;
    for (var i = 0; i < n; i++) {
      var p0 = noktalar[(i - 1 + n) % n], p1 = noktalar[i], p2 = noktalar[(i + 1) % n], p3 = noktalar[(i + 2) % n];
      for (var s = 0; s < adimSayisi; s++) {
        var t = s / adimSayisi, t2 = t * t, t3 = t2 * t;
        var x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        var z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        out.push([x, z]);
      }
    }
    return out;
  }

  /** Noktanın poligona en yakın uzaklığı: {d, i, t} (i = parça başlangıç indeksi) */
  function yolaUzaklik(poly, x, z) {
    var en2 = 1e18, enI = 0, enT = 0, n = poly.length;
    for (var i = 0; i < n; i++) {
      var a = poly[i], b = poly[(i + 1) % n];
      var ax = a[0], az = a[1];
      var dx = b[0] - ax, dz = b[1] - az;
      var l2 = dx * dx + dz * dz;
      var t = l2 > 1e-9 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      var px = ax + dx * t, pz = az + dz * t;
      var ex = x - px, ez = z - pz;
      var d2 = ex * ex + ez * ez;
      if (d2 < en2) { en2 = d2; enI = i; enT = t; }
    }
    return { d: Math.sqrt(en2), i: enI, t: enT };
  }

  // ============================================================ Arazi
  function yukseklikKar(x, z, tohum) {
    var a = fbm(x * 0.0042 + 31.7, z * 0.0042 + 11.3, tohum, 4);
    var b = fbm(x * 0.0017 + 7.1, z * 0.0017 + 3.9, tohum + 77, 3);
    var y = (a - 0.52) * 42 + (b - 0.5) * 30;
    // kuzeyde (z < 0) yükselen sırt
    var sirt = Math.max(0, 1 - Math.abs(z + 210 + (fbm(x * 0.0032, 0, tohum + 5, 2) - 0.5) * 210) / 85);
    y += sirt * 16 * (0.4 + 0.6 * duzKes(260, 40, x));
    return y;
  }

  function yukseklikCamur(x, z, tohum) {
    var a = fbm(x * 0.0050 + 17.3, z * 0.0050 + 5.1, tohum, 4);
    var b = fbm(x * 0.0021 + 2.2, z * 0.0021 + 9.9, tohum + 13, 3);
    return (a - 0.5) * 42 + (b - 0.45) * 26 - 2;
  }

  function yukseklikSehir(x, z, tohum) {
    var m = Math.max(Math.abs(x), Math.abs(z));
    if (m <= 296) return 0;
    var t = duzKes(296, 392, m);
    var hills = (fbm(x * 0.006 + 4.4, z * 0.006 + 8.8, tohum, 3) - 0.35) * 34;
    return t * Math.max(0, hills + 4);
  }

  function Arazi(haritaAd, tohum) {
    this.harita = haritaAd === 'camur' || haritaAd === 'sehir' ? haritaAd : 'kar';
    this.tohum = (tohum | 0) || 1;
    this.N = 161;
    this.boyut = 800;
    this.yarim = 400;
    this.adim = this.boyut / (this.N - 1);   // 5 m
    this.h = new Float32Array(this.N * this.N);
    this.yz = new Uint8Array(this.N * this.N);
    this.yol = [];
    this.kapilar = [];
    this.engeller = [];
    this.nesneler = { agac: [], kaya: [], bina: [], park: [] };
    this.suSeviye = -999;
    this.baslangic = { x: 0, z: 0, aci: 0 };
    this.gok = 'gunduz';
    if (this.harita === 'sehir') this.sehirKur();
    else if (this.harita === 'camur') this.camurKur();
    else this.karKur();
    this.engelDiziniKur();
  }

  Arazi.prototype.gH = function (ix, iz) { return this.h[iz * this.N + ix]; };

  Arazi.prototype.yukseklik = function (x, z) {
    var gx = (x + this.yarim) / this.adim, gz = (z + this.yarim) / this.adim;
    if (gx < 0) gx = 0; else if (gx > this.N - 1.001) gx = this.N - 1.001;
    if (gz < 0) gz = 0; else if (gz > this.N - 1.001) gz = this.N - 1.001;
    var ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz;
    var h = this.h, i = iz * this.N + ix;
    var a = h[i], b = h[i + 1], c = h[i + this.N], d = h[i + this.N + 1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };

  Arazi.prototype.yuzey = function (x, z) {
    var ix = Math.round((x + this.yarim) / this.adim), iz = Math.round((z + this.yarim) / this.adim);
    if (ix < 0) ix = 0; else if (ix >= this.N) ix = this.N - 1;
    if (iz < 0) iz = 0; else if (iz >= this.N) iz = this.N - 1;
    return this.yz[iz * this.N + ix];
  };

  Arazi.prototype.egim = function (x, z) {
    var e = 2.5;
    var dx = (this.yukseklik(x + e, z) - this.yukseklik(x - e, z)) / (2 * e);
    var dz = (this.yukseklik(x, z + e) - this.yukseklik(x, z - e)) / (2 * e);
    return Math.sqrt(dx * dx + dz * dz);
  };

  // --- engel dizini (16 m hücre) ---
  Arazi.prototype.engelDiziniKur = function () {
    this._dizin = {};
    var e = this.engeller;
    for (var i = 0; i < e.length; i++) {
      var o = e[i];
      // +2 m pay: komşu hücredeki engel de yakalanabilsin
      var r = (o.t === 'k' ? Math.max(o.hx, o.hz) : o.r) + 2;
      var x0 = Math.floor((o.x - r) / 16), x1 = Math.floor((o.x + r) / 16);
      var z0 = Math.floor((o.z - r) / 16), z1 = Math.floor((o.z + r) / 16);
      for (var ix = x0; ix <= x1; ix++) for (var iz = z0; iz <= z1; iz++) {
        var k = ix * 4096 + iz;
        (this._dizin[k] || (this._dizin[k] = [])).push(o);
      }
    }
  };

  Arazi.prototype.yakinEngeller = function (x, z) {
    var ix = Math.floor(x / 16), iz = Math.floor(z / 16);
    var out = [], dz = this._dizin, k;
    var c = dz[ix * 4096 + iz];
    if (c) out = out.concat(c);
    return out;
  };

  /** En yakın ağaç (vinç çapası) — ön yön tercihi: fx,fz ileri birim vektörü. */
  Arazi.prototype.vincAgaci = function (x, z, fx, fz, menzil) {
    var en = menzil || 42, enI = -1, enSkor = -1e9;
    var a = this.nesneler.agac;
    for (var i = 0; i < a.length; i++) {
      var dx = a[i].x - x, dz = a[i].z - z;
      var d = Math.sqrt(dx * dx + dz * dz);
      if (d > en || d < 5) continue;
      var on = d > 0.01 ? (dx * fx + dz * fz) / d : 0;
      var skor = on * 30 - d;        // önde olanlar tercih edilir
      if (skor > enSkor) { enSkor = skor; enI = i; }
    }
    if (enI < 0) return null;
    return a[enI];
  };

  // --- kapılar (sıralı geçitler) ---
  Arazi.prototype.kapiYerlestir = function (poly, adet, yaricap) {
    var kapilar = [], n = poly.length;
    for (var k = 0; k < adet; k++) {
      var i = Math.floor((k + 0.55) * n / adet) % n;
      var p = poly[i], q = poly[(i + 3) % n];
      var aci = Math.atan2(q[0] - p[0], q[1] - p[1]);
      kapilar.push({ x: p[0], z: p[1], aci: aci, r: yaricap || 9 });
    }
    this.kapilar = kapilar;
  };

  Arazi.prototype.baslangicKur = function (poly, indeks) {
    var n = poly.length, i = indeks || 0;
    var p = poly[i], q = poly[(i + 4) % n];
    this.baslangic = { x: p[0], z: p[1], aci: Math.atan2(q[0] - p[0], q[1] - p[1]) };
  };

  // --- yol boyunca arazi düzleştirme (grid) ---
  Arazi.prototype.yolUygula = function (poly, genislik, yuzey, etki, baseFn) {
    var N = this.N, h = this.h, yz = this.yz, adim = this.adim, yarim = this.yarim, n = poly.length;
    var py = new Float32Array(n);
    for (var i = 0; i < n; i++) py[i] = baseFn(poly[i][0], poly[i][1]);
    // yol yüksekliğini yumuşat (2 tur)
    for (var tur = 0; tur < 2; tur++) {
      var kopya = py.slice();
      for (var j = 0; j < n; j++) {
        var a0 = kopya[(j - 1 + n) % n], b0 = kopya[j], c0 = kopya[(j + 1) % n];
        py[j] = (a0 + b0 + b0 + c0) / 4;
      }
    }
    // mesafe alanı: her parça yalnız kendi etki kutusundaki hücrelere bakar (hızlı)
    var dist = new Float32Array(N * N); dist.fill(1e9);
    var hedef = new Float32Array(N * N);
    for (var s = 0; s < n; s++) {
      var sa = poly[s], sb = poly[(s + 1) % n];
      var ax = sa[0], az = sa[1], dx = sb[0] - ax, dz = sb[1] - az;
      var l2 = dx * dx + dz * dz || 1e-9;
      var bbox = etki + 2.5;
      var ix0 = Math.max(0, Math.floor((Math.min(ax, sb[0]) - bbox + yarim) / adim));
      var ix1 = Math.min(N - 1, Math.ceil((Math.max(ax, sb[0]) + bbox + yarim) / adim));
      var iz0 = Math.max(0, Math.floor((Math.min(az, sb[1]) - bbox + yarim) / adim));
      var iz1 = Math.min(N - 1, Math.ceil((Math.max(az, sb[1]) + bbox + yarim) / adim));
      var pyA = py[s], pyB = py[(s + 1) % n];
      for (var iz = iz0; iz <= iz1; iz++) {
        var z = iz * adim - yarim;
        for (var ix = ix0; ix <= ix1; ix++) {
          var x = ix * adim - yarim;
          var t = ((x - ax) * dx + (z - az) * dz) / l2;
          t = t < 0 ? 0 : (t > 1 ? 1 : t);
          var ex = x - (ax + dx * t), ez = z - (az + dz * t);
          var d = Math.sqrt(ex * ex + ez * ez);
          var idx = iz * N + ix;
          if (d < dist[idx]) { dist[idx] = d; hedef[idx] = lerp(pyA, pyB, t); }
        }
      }
    }
    for (var k = 0; k < N * N; k++) {
      var dk = dist[k];
      if (dk >= etki) continue;
      var w = 1 - duzKes(genislik + 1.2, etki, dk);
      h[k] = h[k] * (1 - w) + hedef[k] * w;
      if (dk < genislik) yz[k] = yuzey;
    }
  };

  /** Izgara üzerinden eğim (hızlı, yukseklik() çağırmaz) */
  Arazi.prototype.gridEgim = function (ix, iz) {
    var N = this.N, h = this.h, i = iz * N + ix, adim = this.adim;
    var xm = ix > 0 ? h[i - 1] : h[i], xp = ix < N - 1 ? h[i + 1] : h[i];
    var zm = iz > 0 ? h[i - N] : h[i], zp = iz < N - 1 ? h[i + N] : h[i];
    var dx = (xp - xm) / (2 * adim), dz = (zp - zm) / (2 * adim);
    return Math.sqrt(dx * dx + dz * dz);
  };

  // --- ortak tarla: ağaç / kaya serpme ---
  Arazi.prototype.serp = function (rnd, adet, cb) {
    for (var i = 0; i < adet; i++) {
      var x = (rnd() * 2 - 1) * 384, z = (rnd() * 2 - 1) * 384;
      cb(x, z);
    }
  };

  Arazi.prototype.agacEkle = function (x, z, olcek) {
    this.nesneler.agac.push({ x: x, z: z, s: olcek });
    this.engeller.push({ t: 'd', x: x, z: z, r: 0.42 * olcek, tip: 'agac' });
  };

  Arazi.prototype.kayaEkle = function (x, z, olcek) {
    this.nesneler.kaya.push({ x: x, z: z, s: olcek });
    this.engeller.push({ t: 'd', x: x, z: z, r: 0.72 * olcek, tip: 'kaya' });
  };

  // ============================================================ HARİTA: KAR GEÇİDİ
  Arazi.prototype.karKur = function () {
    var T = this.tohum;
    function base(x, z) { return yukseklikKar(x, z, T); }
    var noktalar = [
      [10, 40], [92, 96], [150, 178], [120, 268], [30, 318], [-78, 282], [-162, 208],
      [-196, 112], [-142, 22], [-74, -52], [-10, -128], [78, -160], [166, -120], [206, -28], [130, 30]
    ];
    // tohuma göre hafif kaydırma
    var rn = aki(T ^ 0x51ed);
    noktalar = noktalar.map(function (p) { return [p[0] + (rn() - 0.5) * 26, p[1] + (rn() - 0.5) * 26]; });
    this.yol = catmull(noktalar, 12);

    var N = this.N;
    for (var iz = 0; iz < N; iz++) {
      for (var ix = 0; ix < N; ix++) {
        var x = ix * this.adim - this.yarim, z = iz * this.adim - this.yarim;
        this.h[iz * N + ix] = base(x, z);
      }
    }
    this.yolUygula(this.yol, 5.6, YUZEY.KAR_YOL, 17, base);

    // yüzey: kar + çamur lekeleri + kayalık eğim
    for (var iz2 = 0; iz2 < N; iz2++) {
      for (var ix2 = 0; ix2 < N; ix2++) {
        var idx = iz2 * N + ix2;
        if (this.yz[idx] === YUZEY.KAR_YOL) continue;
        var x2 = ix2 * this.adim - this.yarim, z2 = iz2 * this.adim - this.yarim;
        var m = fbm(x2 * 0.012 + 50, z2 * 0.012 + 50, T + 31, 3);
        var yz = YUZEY.KAR;
        if (m > 0.60) yz = YUZEY.CAMUR;
        this.yz[idx] = yz;
      }
    }
    // eğimden kaya yüzeyi
    var kopya = this.yz.slice();
    for (var iz3 = 0; iz3 < N; iz3++) for (var ix3 = 0; ix3 < N; ix3++) {
      var idx3 = iz3 * N + ix3;
      if (kopya[idx3] !== YUZEY.KAR) continue;
      if (this.gridEgim(ix3, iz3) > 0.52) this.yz[idx3] = YUZEY.TOPRAK; // çıplak yamaç
    }

    // başlangıç + kapılar
    this.baslangicKur(this.yol, 0);
    this.kapiYerlestir(this.yol, 7, 9);

    // ağaçlar / kayalar / kulübeler
    var rnd = aki(T ^ 0x2f1c);
    var yol = this.yol, karA = this;
    this.serp(rnd, 560, function (x, z) {
      var u = yolaUzaklik(yol, x, z);
      if (u.d < 11) return;
      var d0 = Math.sqrt((x - karA.baslangic.x) * (x - karA.baslangic.x) + (z - karA.baslangic.z) * (z - karA.baslangic.z));
      if (d0 < 26) return;
      if (karA.egim(x, z) > 0.75) return;
      karA.agacEkle(x, z, 0.75 + rnd() * 0.85);
    });
    this.serp(rnd, 130, function (x, z) {
      var u = yolaUzaklik(yol, x, z);
      if (u.d < 12) return;
      var d0 = Math.sqrt((x - karA.baslangic.x) * (x - karA.baslangic.x) + (z - karA.baslangic.z) * (z - karA.baslangic.z));
      if (d0 < 30) return;
      karA.kayaEkle(x, z, 0.7 + rnd() * 1.9);
    });
    // 3 kulübe (yol kenarında)
    var kulube = [0.33, 0.6, 0.86];
    for (var k = 0; k < kulube.length; k++) {
      var pi = Math.floor(this.yol.length * kulube[k]) % this.yol.length;
      var p = this.yol[pi], q = this.yol[(pi + 2) % this.yol.length];
      var dx = q[0] - p[0], dz = q[1] - p[1], l = Math.sqrt(dx * dx + dz * dz) || 1;
      var nx = -dz / l, nz = dx / l;
      var bx = p[0] + nx * 16, bz = p[1] + nz * 16;
      this.nesneler.bina.push({ x: bx, z: bz, hx: 4.2, hz: 3.4, h: 3.2, aci: Math.atan2(dz, dx), tip: 'kulube' });
      this.engeller.push({ t: 'k', x: bx, z: bz, hx: 4.4, hz: 3.6, tip: 'kulube' });
    }
    this.gok = 'kar';
  };

  // ============================================================ HARİTA: ÇAMUR ORMANI
  Arazi.prototype.camurKur = function () {
    var T = this.tohum;
    function base(x, z) { return yukseklikCamur(x, z, T); }
    var noktalar = [
      [-20, -30], [70, 20], [128, 105], [96, 196], [8, 236], [-92, 208], [-168, 130],
      [-184, 38], [-118, -34], [-58, -112], [26, -170], [116, -152], [174, -78], [150, -4]
    ];
    var rn = aki(T ^ 0x77aa);
    noktalar = noktalar.map(function (p) { return [p[0] + (rn() - 0.5) * 24, p[1] + (rn() - 0.5) * 24]; });
    this.yol = catmull(noktalar, 12);

    var N = this.N;
    for (var iz = 0; iz < N; iz++) {
      for (var ix = 0; ix < N; ix++) {
        var x = ix * this.adim - this.yarim, z = iz * this.adim - this.yarim;
        this.h[iz * N + ix] = base(x, z);
      }
    }
    // bataklık: alçak yerler düzleşir, su seviyesinin altına iner
    for (var i = 0; i < this.h.length; i++) {
      var y = this.h[i];
      if (y < -4.2) this.h[i] = -5.9 - Math.max(0, -(y + 4.2)) * 0.08;
      else if (y < -2.4) this.h[i] = lerp(-4.6, -2.4, (y + 4.2) / 1.8); // bataklık kıyısı
    }
    this.yolUygula(this.yol, 4.6, YUZEY.TOPRAK, 14, base);
    this.suSeviye = -4.95;

    for (var iz2 = 0; iz2 < N; iz2++) {
      for (var ix2 = 0; ix2 < N; ix2++) {
        var idx = iz2 * N + ix2;
        if (this.yz[idx] === YUZEY.TOPRAK) {
          // yol suyun altındaysa bataklık
          if (this.h[idx] < this.suSeviye + 0.35) this.yz[idx] = YUZEY.SU;
          continue;
        }
        var x2 = ix2 * this.adim - this.yarim, z2 = iz2 * this.adim - this.yarim;
        var hh = this.h[idx];
        var m = fbm(x2 * 0.011 + 21, z2 * 0.011 + 66, T + 13, 3);
        var yz = YUZEY.CIMEN;
        if (hh < this.suSeviye) yz = YUZEY.SU;
        else if (hh < this.suSeviye + 0.9) yz = YUZEY.CAMUR;
        else if (m > 0.57) yz = YUZEY.CAMUR;
        else if (m < 0.34) yz = YUZEY.TOPRAK;
        this.yz[idx] = yz;
      }
    }

    this.baslangicKur(this.yol, 0);
    this.kapiYerlestir(this.yol, 7, 9);

    var rnd = aki(T ^ 0x3b7d);
    var yol = this.yol, ca = this, su = this.suSeviye;
    this.serp(rnd, 900, function (x, z) {
      var u = yolaUzaklik(yol, x, z);
      if (u.d < 9) return;
      if (ca.yukseklik(x, z) < su + 0.55) return;
      var d0 = Math.sqrt((x - ca.baslangic.x) * (x - ca.baslangic.x) + (z - ca.baslangic.z) * (z - ca.baslangic.z));
      if (d0 < 24) return;
      ca.agacEkle(x, z, 0.8 + rnd() * 0.9);
    });
    this.serp(rnd, 110, function (x, z) {
      var u = yolaUzaklik(yol, x, z);
      if (u.d < 10) return;
      if (ca.yukseklik(x, z) < su + 0.6) return;
      ca.kayaEkle(x, z, 0.7 + rnd() * 1.7);
    });
    this.gok = 'yagmur';
  };

  // ============================================================ HARİTA: ŞEHİR
  Arazi.prototype.sehirKur = function () {
    var T = this.tohum, N = this.N, self = this;
    function base(x, z) { return yukseklikSehir(x, z, T); }
    for (var iz = 0; iz < N; iz++) for (var ix = 0; ix < N; ix++) {
      this.h[iz * N + ix] = base(ix * this.adim - this.yarim, iz * this.adim - this.yarim);
    }
    for (var iz2 = 0; iz2 < N; iz2++) for (var ix2 = 0; ix2 < N; ix2++) {
      var x = ix2 * this.adim - this.yarim, z = iz2 * this.adim - this.yarim;
      var yz;
      if (Math.abs(x) <= 292 && Math.abs(z) <= 292) {
        var dx = Math.abs(x - Math.round(x / 64) * 64);
        var dz = Math.abs(z - Math.round(z / 64) * 64);
        if (dx < 8 || dz < 8) yz = YUZEY.ASFALT;
        else if (dx < 11.5 || dz < 11.5) yz = YUZEY.KALDIRIM;
        else yz = YUZEY.CIMEN;
      } else {
        yz = this.h[iz2 * N + ix2] > 6 ? YUZEY.CIMEN : YUZEY.TOPRAK;
      }
      this.yz[iz2 * N + ix2] = yz;
    }

    // şehir turu yolu (kapılar için) — cadde ızgarasında kare tur
    var loop = [];
    function kenar(ax, az, bx, bz) {
      var n = Math.max(1, Math.round(Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az)) / 8));
      for (var i = 0; i < n; i++) loop.push([lerp(ax, bx, i / n), lerp(az, bz, i / n)]);
    }
    kenar(-128, 192, -128, -128);
    kenar(-128, -128, 128, -128);
    kenar(128, -128, 128, 128);
    kenar(128, 128, -128, 128);
    kenar(-128, 128, -128, 192);
    this.yol = loop;
    this.baslangic = { x: -128, z: 196, aci: Math.PI };  // kuzeye (z azalır) bakar
    this.kapiYerlestir(loop, 8, 10);

    // binalar: 8x8 blok
    for (var bi = 0; bi < 8; bi++) {
      for (var bj = 0; bj < 8; bj++) {
        var x0 = -256 + bi * 64, z0 = -256 + bj * 64;
        var cx = x0 + 32, cz = z0 + 32;
        var h0 = karistir(bi, bj, T + 5);
        if (h0 < 0.17) {                       // park
          this.nesneler.park.push({ x: cx, z: cz, hx: 20, hz: 20 });
          var pr = aki(Math.floor(h0 * 1e9) + bi * 977 + bj * 131);
          for (var k = 0; k < 14; k++) {
            var tx = cx + (pr() * 2 - 1) * 17, tz = cz + (pr() * 2 - 1) * 17;
            this.agacEkle(tx, tz, 0.8 + pr() * 0.6);
          }
          continue;
        }
        // 2x2 parsel
        for (var pi = 0; pi < 2; pi++) for (var pj = 0; pj < 2; pj++) {
          var r = aki(Math.floor(karistir(bi * 2 + pi, bj * 2 + pj, T + 91) * 1e9));
          if (r() < 0.14) continue;            // boş parsel (otopark)
          var lx = x0 + 11 + pi * 21 + 10.5, lz = z0 + 11 + pj * 21 + 10.5;
          var w = 11 + r() * 7, d = 11 + r() * 7;
          var hh = 9 + r() * r() * 52;
          if (bi === 3 && bj === 4 && pi === 0 && pj === 0) hh = 74;      // anıt kule
          if (bi === 4 && bj === 3 && pi === 1 && pj === 1) hh = 58;
          var bx = lx + (r() - 0.5) * 2.2, bz = lz + (r() - 0.5) * 2.2;
          var tip = Math.floor(r() * 3);
          this.nesneler.bina.push({ x: bx, z: bz, hx: w / 2, hz: d / 2, h: hh, tip: tip });
          this.engeller.push({ t: 'k', x: bx, z: bz, hx: w / 2, hz: d / 2, tip: 'bina' });
        }
      }
    }
    // kent dışı ağaçlar / kayalar
    var rnd = aki(T ^ 0x9f3a);
    this.serp(rnd, 170, function (x, z) {
      if (Math.max(Math.abs(x), Math.abs(z)) < 300) return;
      if (Math.max(Math.abs(x), Math.abs(z)) > 384) return;
      self.agacEkle(x, z, 0.8 + rnd() * 0.9);
    });
    this.serp(rnd, 50, function (x, z) {
      if (Math.max(Math.abs(x), Math.abs(z)) < 300) return;
      if (Math.max(Math.abs(x), Math.abs(z)) > 384) return;
      self.kayaEkle(x, z, 0.6 + rnd() * 1.5);
    });
    this.gok = 'aksam';
  };

  // ============================================================ ARAÇ
  function aracUret(x, z, aci, lastikAd) {
    var lt = LASTIKLER[lastikAd] ? lastikAd : 'karma';
    var a = {
      lastik: lt, lastikKat: LASTIKLER[lt].kat,
      x: x, y: 0, z: z,
      vx: 0, vy: 0, vz: 0,
      q: qYaw(aci || 0),
      wx: 0, wy: 0, wz: 0,
      direksiyon: 0,     // girdi -1..1
      direksiyonAci: 0,  // radyan
      girisGaz: 0, girisFren: 0, girisElFreni: 0, girisVinc: 0,
      vites: 1, devir: 850, hizKm: 0, hizIleri: 0,
      teker: [], tekerDon: 0,
      kayma: 0, tekerKayma: 0, yuzey: YUZEY.KAR, su: 0,
      carpma: 0, devrildi: 0, geriSayac: 0, frenIsik: 0,
      guc: 0, gaz: 0,
      vinc: { aktif: 0, ax: 0, az: 0 },
      _sik: [0, 0, 0, 0], _temas: [0, 0, 0, 0]
    };
    for (var i = 0; i < 4; i++) {
      a.teker.push({
        x: (i % 2 === 0 ? 1 : -1) * ARAC.izYari,
        z: (i < 2 ? 1 : -1) * ARAC.izUzunluk,
        on: i < 2,
        don: 0, temas: 0, sik: 0, kayma: 0, yuzey: 0
      });
    }
    return a;
  }

  /** Ana simülasyon adımı. girdi: {gaz, fren, direksiyon, elFreni, vinc} */
  function adim(a, arazi, dt, girdi) {
    if (dt <= 0) return;
    if (dt > 0.05) dt = 0.05;

    var gaz = kis(girdi.gaz || 0, 0, 1);
    var fren = kis(girdi.fren || 0, 0, 1);
    var direksiyon = kis(girdi.direksiyon || 0, -1, 1);
    var elFreni = girdi.elFreni ? 1 : 0;
    var vincIstek = girdi.vinc ? 1 : 0;
    a.girisGaz = gaz; a.girisFren = fren; a.girisElFreni = elFreni; a.girisVinc = vincIstek;

    // ---- yönelim vektörleri
    var q = a.q;
    var up = qdondur(q, 0, 1, 0);
    var ileri = qdondur(q, 0, 0, 1);
    // hız (m/s)
    var vx = a.vx, vy = a.vy, vz = a.vz;
    var hiz = Math.sqrt(vx * vx + vy * vy + vz * vz);
    var hizIleri = vx * ileri[0] + vy * ileri[1] + vz * ileri[2];
    a.hizIleri = hizIleri;
    a.hizKm = hiz * 3.6;

    // ---- vites mantığı (geri vites: dururken frene bas)
    if (a.vites > 0) {
      if (hizIleri < 0.8 && fren > 0.2 && gaz < 0.05) {
        a.geriSayac += dt;
        if (a.geriSayac > 0.22) { a.vites = -1; a.geriSayac = 0; }
      } else a.geriSayac = 0;
      // otomatik vites
      var esik = [0, 24, 46, 72, 104, 150];
      if (a.vites >= 1 && a.vites < 5 && a.hizKm > esik[a.vites]) a.vites++;
      if (a.vites > 1 && a.hizKm < esik[a.vites - 1] - 7) a.vites--;
    } else {
      if (gaz > 0.15) a.vites = 1;
      else if (hizIleri < -0.2 && fren < 0.05 && gaz < 0.05) { /* yavaşça durur */ }
    }

    // ---- direksiyon açısı (hıza duyarlı)
    var enBuyukAci = lerp(0.58, 0.16, kis(a.hizKm / 110, 0, 1));
    var hedefAci = -direksiyon * enBuyukAci;   // sağ (+) → aracın sağına
    a.direksiyonAci += (hedefAci - a.direksiyonAci) * kis(dt * 8, 0, 1);

    // ---- motor
    var vitesOran = a.vites > 0 ? ARAC.vitesOran[a.vites] : ARAC.geriOran;
    var tekerRpm = (Math.abs(hizIleri) / (2 * Math.PI * ARAC.tekerR) * 60);
    var devir = tekerRpm * vitesOran * ARAC.sonDisli;
    if (a.vites > 0) {
      var bosaDevir = 900 + gaz * 2400 * kis(1 - Math.abs(hizIleri) / 5, 0, 1);
      if (devir < bosaDevir) devir = bosaDevir;
    } else {
      var geriDevir = 1000 + fren * 1800 * kis(1 - Math.abs(hizIleri) / 4, 0, 1);
      if (devir < geriDevir) devir = geriDevir;
    }
    devir = kis(devir, 820, 6400);
    a.devir = devir;

    var torkEgri = 1 - Math.pow((devir - 3300) / 3300, 2) * 0.45;   // 1 → tepe, kenarlarda 0.55
    torkEgri = kis(torkEgri, 0.35, 1);
    var tork = ARAC.motorTork * torkEgri;
    if (devir > 6100) tork *= kis(1 - (devir - 6100) / 300, 0, 1);  // devir kesici
    a.guc = tork * devir / 9549; // kW (gösterim için)

    var cekisKuvvet = 0;
    if (a.vites > 0) cekisKuvvet = gaz * tork * vitesOran * ARAC.sonDisli * 0.90 / ARAC.tekerR;
    else cekisKuvvet = -fren * tork * ARAC.geriOran * ARAC.sonDisli * 0.88 / ARAC.tekerR;
    if (a.vites < 0 && hizIleri < -6) cekisKuvvet = 0;
    if (a.vites > 0 && elFreni) cekisKuvvet = 0;
    // 4 tekerden çekiş: her teker %25
    cekisKuvvet *= 0.25;

    // ---- kuvvet / tork toplamları
    var fx = 0, fy = -9.81 * ARAC.kutle, fz = 0;   // yerçekimi burada
    var tx = 0, ty = 0, tz = 0;
    var kaymaToplam = 0, temasSayisi = 0;

    var cosD = Math.cos(a.direksiyonAci), sinD = Math.sin(a.direksiyonAci);
    var m = ARAC.kutle;

    for (var i = 0; i < 4; i++) {
      var t = a.teker[i];
      // bağlantı noktası (dünya)
      var lx = t.x, ly = ARAC.baglantiY, lz = t.z;
      // yerel → dünya (quaternion)
      var A = qdondur(q, lx, ly, lz);
      var ax = a.x + A[0], ay = a.y + A[1], az = a.z + A[2];
      var upY = Math.max(0.35, up[1]);
      var zemin = arazi.yukseklik(ax, az);
      var D = (ay - zemin) / upY;
      var s = D - ARAC.tekerR;
      var sik = ARAC.s0 - s;
      var temas = s < ARAC.s0 + ARAC.maxSalinim;
      t.temas = temas ? 1 : 0;
      t.sik = sik > 0 ? sik : 0;
      if (!temas) { t.kayma = 0; continue; }
      temasSayisi++;

      // süspansiyon normal kuvveti
      if (sik > ARAC.maxSik) sik = ARAC.maxSik + (sik - ARAC.maxSik) * 5; // sert durdurucu
      if (sik < 0) sik = 0;
      // bağlantı noktası hızı: v + w × r
      var rx = A[0], ry = A[1], rz = A[2];
      var vax = vx + (a.wy * rz - a.wz * ry);
      var vay = vy + (a.wz * rx - a.wx * rz);
      var vaz = vz + (a.wx * ry - a.wy * rx);
      var vUp = vax * up[0] + vay * up[1] + vaz * up[2];
      var N = ARAC.yayK * sik - ARAC.yayC * vUp;
      if (N < 0) N = 0;

      // normal kuvvet (up yönünde)
      fx += up[0] * N; fy += up[1] * N; fz += up[2] * N;
      // tork: r × F_n
      tx += ry * (up[2] * N) - rz * (up[1] * N);
      ty += rz * (up[0] * N) - rx * (up[2] * N);
      tz += rx * (up[1] * N) - ry * (up[0] * N);

      // temas noktası (yere değen nokta)
      var Px = ax - up[0] * D, Py = ay - up[1] * D, Pz = az - up[2] * D;
      // P'deki hız
      var rpx = Px - a.x, rpy = Py - a.y, rpz = Pz - a.z;
      var vpx = vx + (a.wy * rpz - a.wz * rpy);
      var vpy = vy + (a.wz * rpx - a.wx * rpz);
      var vpz = vz + (a.wx * rpy - a.wy * rpx);

      // teker yönü (direksiyonlu → ön tekerler)
      var dd = t.on ? a.direksiyonAci : 0;
      var cd = Math.cos(dd), sd = Math.sin(dd);
      // yerel teker yönü: (sin, 0, cos)
      var yl = qdondur(q, sd, 0, cd);
      // yatay düzleme izdüşür: yl - up * dot(yl, up)
      var dyu = yl[0] * up[0] + yl[1] * up[1] + yl[2] * up[2];
      var wx2 = yl[0] - up[0] * dyu, wy2 = yl[1] - up[1] * dyu, wz2 = yl[2] - up[2] * dyu;
      var wl = Math.sqrt(wx2 * wx2 + wy2 * wy2 + wz2 * wz2) || 1;
      wx2 /= wl; wy2 /= wl; wz2 /= wl;
      // sağ yön: up × ileri
      var rtx = up[1] * wz2 - up[2] * wy2;
      var rty = up[2] * wx2 - up[0] * wz2;
      var rtz = up[0] * wy2 - up[1] * wx2;

      var vLong = vpx * wx2 + vpy * wy2 + vpz * wz2;
      var vLat = vpx * rtx + vpy * rty + vpz * rtz;

      var yz = arazi.yuzey(Px, Pz);
      t.yuzey = yz;
      var oz = YUZEYLER[yz];
      var mu = oz.mu;
      if (a.lastikKat) mu *= a.lastikKat[yz];
      // çamurda/karda yüksek hızda biraz daha az tutunma
      if (yz === YUZEY.KAR || yz === YUZEY.KAR_YOL) mu *= lerp(1.05, 0.85, kis(Math.abs(vLong) / 25, 0, 1));

      var maxYan = mu * N * 0.92;
      var maxBoy = mu * N;

      // yanal kuvvet (kayma)
      var yanIstenen = -vLat * 14000;
      var yan = kis(yanIstenen, -maxYan, maxYan);
      if (Math.abs(yanIstenen) > maxYan) {
        t.kayma = kis((Math.abs(yanIstenen) - maxYan) / Math.max(2000, maxYan), 0, 1);
      }

      // boyuna kuvvet
      var boyIstenen = cekisKuvvet;
      // motor freni + duruş tutunması (gaz yokken araç yokuşta kendiliğinden kayıp gitmesin)
      if (a.vites > 0 && gaz < 0.05) {
        if (Math.abs(vLong) < 0.9) boyIstenen += -vLong * 22000;
        else boyIstenen += -Math.sign(vLong) * 900;
      } else if (a.vites < 0 && fren < 0.05) {
        if (Math.abs(vLong) < 0.9) boyIstenen += -vLong * 22000;
      }
      if (a.vites > 0 && fren > 0.02 && !elFreni) {
        // fren: harekete ters yön
        var frenGuc = fren * 13000;
        boyIstenen += -Math.sign(vLong) * frenGuc;
      }
      // el freni (arka tekerlekler kilitlenir)
      if (t.on === false && elFreni) {
        boyIstenen = -Math.sign(vLong) * Math.min(Math.abs(vLong) * 9000 + 4000, maxBoy * 0.95);
        maxYan *= 0.42;
        yan = kis(-vLat * 14000, -maxYan, maxYan);
      }
      // yuvarlanma direnci
      boyIstenen += -Math.sign(vLong) * oz.yuv * N * 1.0;
      // eğimden kaynaklanan aşağı kayma zaten yerçekimiyle geliyor.

      var boy = kis(boyIstenen, -maxBoy, maxBoy);
      if (Math.abs(boyIstenen) > maxBoy) {
        var oran = (Math.abs(boyIstenen) - maxBoy) / Math.max(2000, maxBoy);
        t.kayma = Math.max(t.kayma || 0, kis(oran, 0, 1));
      }

      // tker dönüşü (görsel)
      t.don += (vLong / ARAC.tekerR) * dt;

      var Fx = wx2 * boy + rtx * yan;
      var Fy = wy2 * boy + rty * yan;
      var Fz = wz2 * boy + rtz * yan;
      fx += Fx; fy += Fy; fz += Fz;
      // tork: rP × F
      tx += rpy * Fz - rpz * Fy;
      ty += rpz * Fx - rpx * Fz;
      tz += rpx * Fy - rpy * Fx;

      kaymaToplam += t.kayma || 0;

      // su içindeyse ek direnç
      if (yz === YUZEY.SU) {
        fx += -vx * 280; fy += -vy * 280; fz += -vz * 280;
      }
    }
    a.yuzey = arazi.yuzey(a.x, a.z);
    a.su = a.yuzey === YUZEY.SU ? 1 : 0;
    a.tekerKayma = kaymaToplam / 4;

    // ---- hava direnci
    var hiz2 = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (hiz2 > 0.05) {
      var dragK = 0.62;   // 0.5 * rho * Cd * A
      fx += -dragK * hiz2 * vx; fy += -dragK * hiz2 * vy; fz += -dragK * hiz2 * vz;
    }

    // ---- vinç (ağaca halat)
    if (vincIstek && !a.vinc.aktif) {
      var agac = arazi.vincAgaci(a.x, a.z, ileri[0], ileri[2], 44);
      if (agac) { a.vinc.aktif = 1; a.vinc.ax = agac.x; a.vinc.az = agac.z; }
    } else if (!vincIstek && a.vinc.aktif) {
      a.vinc.aktif = 0;
    }
    if (a.vinc.aktif) {
      var vdx = a.vinc.ax - a.x, vdz = a.vinc.az - a.z;
      var vd = Math.sqrt(vdx * vdx + vdz * vdz);
      if (vd < 5.5) {
        a.vinc.aktif = 0;
      } else {
        vdx /= vd; vdz /= vd;
        var yaklasma = vx * vdx + vz * vdz;         // çapaya doğru hız
        var guc = 15000 * kis(1 - yaklasma / 5, 0.15, 1);
        fx += vdx * guc; fz += vdz * guc;
        fy += 1500;
      }
    }

    // ---- devrilme koruması: gövde tepesi yere değmesin (hafif sürtünme)
    var altY = arazi.yukseklik(a.x, a.z) + 0.55;
    if (a.y < altY) {
      a.y = altY;
      if (a.vy < 0) a.vy = -a.vy * 0.15;
      vx *= 0.94; vz *= 0.94;
      fx *= 0.2; fz *= 0.2;
    }
    a.devrildi = up[1] < 0.25 ? 1 : 0;

    // ---- hızlanma
    var axTop = fx / ARAC.kutle, ayTop = fy / ARAC.kutle, azTop = fz / ARAC.kutle;
    a.vx += axTop * dt; a.vy += ayTop * dt; a.vz += azTop * dt;

    // ---- açısal: torku gövde çerçevesine taşı → eksen eylemsizlikleri
    var tb = qTersDondur(q, tx, ty, tz);
    var wbx = a.wbx || 0, wby = a.wby || 0, wbz = a.wbz || 0;
    wbx += (tb[0] / ARAC.Ix) * dt;
    wby += (tb[1] / ARAC.Iy) * dt;
    wbz += (tb[2] / ARAC.Iz) * dt;
    // hafif sönümleme (gövde stabilizesi)
    var sonum = 1 - kis(dt * 0.55, 0, 1);
    wbx *= sonum; wby *= sonum; wbz *= sonum;
    a.wbx = wbx; a.wby = wby; a.wbz = wbz;
    var ww = qdondur(q, wbx, wby, wbz);
    a.wx = ww[0]; a.wy = ww[1]; a.wz = ww[2];

    // ---- tümleştir
    a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;

    // quaternion: dq = 0.5 * (w) ⊗ q
    var hdt = 0.5 * dt;
    var nqx = q[0] + hdt * (a.wx * q[3] + a.wy * q[2] - a.wz * q[1]);
    var nqy = q[1] + hdt * (a.wy * q[3] + a.wz * q[0] - a.wx * q[2]);
    var nqz = q[2] + hdt * (a.wz * q[3] + a.wx * q[1] - a.wy * q[0]);
    var nqw = q[3] - hdt * (a.wx * q[0] + a.wy * q[1] + a.wz * q[2]);
    var ql = Math.sqrt(nqx * nqx + nqy * nqy + nqz * nqz + nqw * nqw) || 1;
    a.q = [nqx / ql, nqy / ql, nqz / ql, nqw / ql];

    // ---- engellere çarpışma
    a.carpma = 0;
    var R = ARAC.govdeR;
    var eng = arazi.yakinEngeller(a.x, a.z);
    for (var e = 0; e < eng.length; e++) {
      var o = eng[e];
      var nx = 0, nz = 0, it = 0;
      if (o.t === 'd') {
        var ex = a.x - o.x, ez = a.z - o.z;
        var dd2 = ex * ex + ez * ez;
        var rr = o.r + R;
        if (dd2 < rr * rr) {
          var d = Math.sqrt(dd2) || 0.001;
          nx = ex / d; nz = ez / d; it = rr - d;
        }
      } else {
        // kutu (AABB)
        var cxp = kis(a.x, o.x - o.hx, o.x + o.hx);
        var czp = kis(a.z, o.z - o.hz, o.z + o.hz);
        var ex2 = a.x - cxp, ez2 = a.z - czp;
        var dd3 = ex2 * ex2 + ez2 * ez2;
        if (dd3 < R * R) {
          if (dd3 > 1e-8) {
            var d2 = Math.sqrt(dd3);
            nx = ex2 / d2; nz = ez2 / d2; it = R - d2;
          } else {
            // merkez kutunun içinde → en yakın yüzden dışarı
            var px = o.hx - Math.abs(a.x - o.x), pz = o.hz - Math.abs(a.z - o.z);
            if (px < pz) { nx = Math.sign(a.x - o.x) || 1; it = px + R; }
            else { nz = Math.sign(a.z - o.z) || 1; it = pz + R; }
          }
        }
      }
      if (it > 0) {
        a.x += nx * it; a.z += nz * it;
        var vn = a.vx * nx + a.vz * nz;
        if (vn < 0) {
          a.vx -= nx * vn * 1.25;
          a.vz -= nz * vn * 1.25;
          if (-vn > a.carpma) a.carpma = -vn;
        }
        // biraz yavaşlat
        a.vx *= 0.985; a.vz *= 0.985;
      }
    }

    // ---- harita sınırı
    var sn = arazi.yarim - 8;
    if (a.x > sn) { a.x = sn; if (a.vx > 0) a.vx = -a.vx * 0.2; }
    if (a.x < -sn) { a.x = -sn; if (a.vx < 0) a.vx = -a.vx * 0.2; }
    if (a.z > sn) { a.z = sn; if (a.vz > 0) a.vz = -a.vz * 0.2; }
    if (a.z < -sn) { a.z = -sn; if (a.vz < 0) a.vz = -a.vz * 0.2; }

    // ---- türetilmiş göstergeler
    a.kayma += ((temasSayisi > 0 ? kaymaToplam / 4 : 0) - a.kayma) * kis(dt * 10, 0, 1);
    a.frenIsik = (fren > 0.05 && a.vites > 0) || elFreni ? 1 : 0;
    return a;
  }

  /** Aracı güvenle bir noktaya koy (sıfırla / yeniden doğ). */
  function aracKoy(a, arazi, x, z, aci) {
    a.x = x; a.z = z;
    a.y = arazi.yukseklik(x, z) + 0.86;
    a.vx = a.vy = a.vz = 0;
    a.wx = a.wy = a.wz = 0; a.wbx = a.wby = a.wbz = 0;
    a.q = qYaw(aci || 0);
    a.vites = 1; a.devir = 850; a.direksiyonAci = 0; a.direksiyon = 0;
    a.vinc.aktif = 0; a.kayma = 0; a.carpma = 0;
    return a;
  }

  // ============================================================ dışa açılan
  kok.FZ = {
    YUZEY: YUZEY,
    YUZEYLER: YUZEYLER,
    ARAC: ARAC,
    LASTIKLER: LASTIKLER,
    Arazi: Arazi,
    aracUret: aracUret,
    adim: adim,
    aracKoy: aracKoy,
    yawQuat: qYaw,
    qdondur: qdondur,
    karistir: karistir,
    fbm: fbm,
    kis: kis
  };
})(typeof window !== 'undefined' ? window : globalThis);
