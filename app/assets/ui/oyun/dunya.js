/* dunya.js — THREE sahne kurulumu: gökyüzü, ışık, arazi mesh'i, ağaç/kaya/bina,
   kar/yağmur, su, kapılar, minimap. Haritaya göre (kar / camur / sehir) değişir. */
var DY = (function () {
  'use strict';
  var T = window.THREE;

  var AYARLAR = {
    kar: {
      gokUst: 0x4f79b4, gokUfuk: 0xdbe6f2, sis: 0xc9d8e8, sisYakin: 45, sisUzak: 520,
      hemiGok: 0xe9f2fc, hemiZemin: 0x8fa2b6, hemiGuc: 0.80,
      gunesRenk: 0xfff1dc, gunesGuc: 2.10, gunesYon: [0.42, 0.60, 0.30],
      agacRenk: 0x8fa9a4, kayaRenk: 0x9ba6b0, zeminPuruz: 0.86,
      kar: 2600, yagmur: 0, su: false,
      agacKar: true, dag: true, dagRenk: 0x7f93ab, yolTipi: 'kar',
      bulut: 0.55, bulutRenk: 0xf2f6fb, zeminRenk: 0xc6d3e2
    },
    camur: {
      gokUst: 0x333d46, gokUfuk: 0x8a9594, sis: 0x7b8788, sisYakin: 25, sisUzak: 300,
      hemiGok: 0xa9b9bc, hemiZemin: 0x3c4630, hemiGuc: 0.72,
      gunesRenk: 0xd8e0d6, gunesGuc: 1.55, gunesYon: [0.3, 0.82, 0.24],
      agacRenk: 0x2c4a2c, kayaRenk: 0x6d746f, zeminPuruz: 0.9,
      kar: 0, yagmur: 2000, su: true,
      agacKar: false, dag: true, dagRenk: 0x3c4a3e, yolTipi: 'camur',
      bulut: 0.85, bulutRenk: 0xb4bec4, zeminRenk: 0x39402f
    },
    sehir: {
      gokUst: 0x0c1630, gokUfuk: 0xd8773a, sis: 0x2a3550, sisYakin: 70, sisUzak: 500,
      hemiGok: 0x4b5f8f, hemiZemin: 0x23262e, hemiGuc: 0.6,
      gunesRenk: 0xa8c2ff, gunesGuc: 0.78, gunesYon: [-0.38, 0.56, 0.5],
      agacRenk: 0x31532c, kayaRenk: 0x5e6660, zeminPuruz: 0.85,
      kar: 0, yagmur: 0, su: false,
      agacKar: false, dag: false, dagRenk: 0x2a3550, yolTipi: null,
      bulut: 0.35, bulutRenk: 0xf6e6d8, zeminRenk: 0x23262d
    }
  };

  // Harita başına zaman seçenekleri (AYARLAR'ın üzerine yazılır)
  var ZAMANLAR = [
    { k: 'gunduz', ad: 'Gündüz' },
    { k: 'aksam', ad: 'Akşam' },
    { k: 'gece', ad: 'Gece' }
  ];
  // Haritanın kendi temel görünümü hangi zaman seçimine denk gelir
  var VARSAYILAN_ZAMAN = { kar: 'gunduz', camur: 'gunduz', sehir: 'aksam' };

  var ZAMAN_AYAR = {
    kar: {
      aksam: {
        gokUst: 0x27365e, gokUfuk: 0xe08a55, sis: 0x6e6c7e, sisYakin: 40, sisUzak: 400,
        hemiGok: 0x8f97b6, hemiZemin: 0x565a66, hemiGuc: 0.60,
        gunesRenk: 0xffb271, gunesGuc: 0.85, gunesYon: [-0.66, 0.18, 0.30], yildiz: 0.30,
        bulut: 0.60, bulutRenk: 0xffb484, zeminRenk: 0x5b5f6e
      },
      gece: {
        gokUst: 0x04070f, gokUfuk: 0x18233c, sis: 0x0c1322, sisYakin: 30, sisUzak: 300,
        hemiGok: 0x2c3a58, hemiZemin: 0x141a24, hemiGuc: 0.30,
        gunesRenk: 0x9fb8ff, gunesGuc: 0.30, gunesYon: [0.30, 0.75, 0.25], yildiz: 1.0,
        bulut: 0.45, bulutRenk: 0x27314a, zeminRenk: 0x1b2230
      }
    },
    camur: {
      aksam: {
        gokUst: 0x2a2f36, gokUfuk: 0xa5764f, sis: 0x6c6458, sisYakin: 22, sisUzak: 280,
        hemiGok: 0x9d8f80, hemiZemin: 0x2e3424, hemiGuc: 0.58,
        gunesRenk: 0xe8a86a, gunesGuc: 0.68, gunesYon: [-0.55, 0.20, 0.30], yildiz: 0.20,
        bulut: 0.85, bulutRenk: 0xd09c74, zeminRenk: 0x2e3324
      },
      gece: {
        gokUst: 0x05080d, gokUfuk: 0x1d2733, sis: 0x0a1016, sisYakin: 18, sisUzak: 220,
        hemiGok: 0x35455c, hemiZemin: 0x151a18, hemiGuc: 0.30,
        gunesRenk: 0xa8c2ff, gunesGuc: 0.26, gunesYon: [0.25, 0.80, 0.30], yildiz: 0.80,
        bulut: 0.70, bulutRenk: 0x28313c, zeminRenk: 0x161b19
      }
    },
    sehir: {
      gunduz: {
        gokUst: 0x3f73a8, gokUfuk: 0xc4d9ec, sis: 0xa8bdd2, sisYakin: 80, sisUzak: 520,
        hemiGok: 0xcfe2f5, hemiZemin: 0x3a3f47, hemiGuc: 1.00,
        gunesRenk: 0xfff0d8, gunesGuc: 1.65, gunesYon: [0.45, 0.62, 0.32], yildiz: 0, cephe: 'gunduz', hale: 0.25,
        bulut: 0.30, bulutRenk: 0xf0f4f8, zeminRenk: 0x3a3e46
      },
      gece: {
        gokUst: 0x03060f, gokUfuk: 0x151d33, sis: 0x0b101c, sisYakin: 55, sisUzak: 420,
        hemiGok: 0x2a3554, hemiZemin: 0x12151c, hemiGuc: 0.32,
        gunesRenk: 0x9fb8ff, gunesGuc: 0.30, gunesYon: [-0.30, 0.70, 0.45], yildiz: 1.0, cephe: 'gece', hale: 1.0,
        bulut: 0.35, bulutRenk: 0x1f2740, zeminRenk: 0x12141a
      }
    }
  };

  /** Harita + zaman → birleşik görünüm ayarı (temel AYARLAR'ı bozmaz). */
  function zamanAyar(harita, zaman) {
    var temel = AYARLAR[harita] || AYARLAR.kar;
    var sonuc = {};
    for (var k in temel) sonuc[k] = temel[k];
    var ek = ZAMAN_AYAR[harita] && ZAMAN_AYAR[harita][zaman];
    if (ek) for (var k2 in ek) sonuc[k2] = ek[k2];
    if (sonuc.yildiz === undefined) sonuc.yildiz = 0;
    if (sonuc.hale === undefined) sonuc.hale = 0.85;
    if (sonuc.bulut === undefined) sonuc.bulut = 0.4;
    if (sonuc.bulutRenk === undefined) sonuc.bulutRenk = 0xf0f4f8;
    if (sonuc.zeminRenk === undefined) sonuc.zeminRenk = sonuc.sis;
    return sonuc;
  }

  // ------------------------------------------------------------------ dokular (canvas)
  function kanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function doku(c, tekrar) {
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (tekrar) t.repeat.set(tekrar, tekrar);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function detayDokusu() {
    var c = kanvas(256, 256), g = c.getContext('2d');
    var im = g.createImageData(256, 256), d = im.data;
    var s = 12345;
    function rnd() { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }
    for (var i = 0; i < 256 * 256; i++) {
      var v = 205 + Math.floor(rnd() * 50);
      d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    for (var k = 0; k < 60; k++) {
      g.fillStyle = 'rgba(' + (rnd() > 0.5 ? '255,255,255' : '0,0,0') + ',' + (0.03 + rnd() * 0.05) + ')';
      g.beginPath();
      g.arc(rnd() * 256, rnd() * 256, 4 + rnd() * 26, 0, 6.3);
      g.fill();
    }
    var t = doku(c, 90);
    t.anisotropy = 8;
    return t;
  }

  // Normal haritası: karo döşemeli sinüs dalgalarından türetilir (doku tekrarı dikişsiz)
  function detayNormalDokusu() {
    var N = 128, c = kanvas(N, N), g = c.getContext('2d');
    var im = g.createImageData(N, N), d = im.data;
    var s = 90210;
    function rnd() { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }
    var dalgalar = [];
    for (var i = 0; i < 14; i++) {
      var fx = Math.round((rnd() * 2 - 1) * 9), fy = Math.round((rnd() * 2 - 1) * 9);
      if (fx === 0 && fy === 0) fx = 1;
      dalgalar.push({ fx: fx, fy: fy, a: 0.5 + rnd(), p: rnd() * 6.2832 });
    }
    function yuk(x, y) {
      var v = 0;
      for (var i = 0; i < dalgalar.length; i++) {
        var w = dalgalar[i];
        v += w.a * Math.sin(6.2832 * (w.fx * x + w.fy * y) / N + w.p);
      }
      return v;
    }
    var guclu = 2.4;
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        var hl = yuk((x - 1 + N) % N, y), hr = yuk((x + 1) % N, y);
        var hu = yuk(x, (y - 1 + N) % N), hd = yuk(x, (y + 1) % N);
        var nx = (hl - hr) * guclu, ny = (hu - hd) * guclu, nz = 1;
        var l = Math.sqrt(nx * nx + ny * ny + nz * nz);
        var k = (y * N + x) * 4;
        d[k] = (nx / l * 0.5 + 0.5) * 255;
        d[k + 1] = (ny / l * 0.5 + 0.5) * 255;
        d[k + 2] = (nz / l * 0.5 + 0.5) * 255;
        d[k + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(90, 90);
    return t;
  }

  // ---- katman dokuları: kar / çamur / kaya / çimen — arazi shader'ında splat ile karıştırılır.
  // Gri tonlu detay çarpanıdır (ortalama ~0.93); renk vertex color'dan gelir.
  function katmanDokusu(tur, tohum) {
    var N = 128, c = kanvas(N, N), g = c.getContext('2d');
    var im = g.createImageData(N, N), d = im.data;
    var s = (tohum | 0) >>> 0;
    function rnd() { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }
    // dikişsiz değer gürültüsü (periyodik ızgara)
    function izgara(p) {
      var gr = new Float32Array(p * p);
      for (var i = 0; i < gr.length; i++) gr[i] = rnd();
      return gr;
    }
    function ornek(gr, p, x, y) {
      var fx = x / N * p, fy = y / N * p;
      var x0 = Math.floor(fx), y0 = Math.floor(fy);
      var tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      var x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
      x0 = x0 % p; y0 = y0 % p;
      var a = gr[y0 * p + x0], b = gr[y0 * p + x1], c2 = gr[y1 * p + x0], d2 = gr[y1 * p + x1];
      return (a * (1 - tx) + b * tx) * (1 - ty) + (c2 * (1 - tx) + d2 * tx) * ty;
    }
    var g4 = izgara(4), g8 = izgara(8), g16 = izgara(16), g32 = izgara(32);
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        var v = 0.50 * ornek(g4, 4, x, y) + 0.28 * ornek(g8, 8, x, y) + 0.15 * ornek(g16, 16, x, y) + 0.07 * ornek(g32, 32, x, y);
        var p = 0.97;
        if (tur === 'kar') {
          // kabarık yığılmalar + kırpışan buz kristalleri
          p = 0.90 + v * 0.21;
          if (rnd() < 0.008) p += 0.12;
        } else if (tur === 'camur') {
          // ıslak-topaklı: koyu çukurlar, açık sıvalar
          p = 0.69 + v * 0.55;
          if (rnd() < 0.02) p -= 0.12;
        } else if (tur === 'kaya') {
          // çatlaklı kaya: ince kırıklar
          var kirik = Math.abs(ornek(g8, 8, x + 37, y + 11) - ornek(g8, 8, x + 37, y + 12));
          p = 0.75 + v * 0.34 - Math.min(0.35, kirik * 5.0);
          if (rnd() < 0.015) p += 0.18;
        } else {
          // çimen: yatay eğilmiş lifler (y yönünde seyrek çizgiler)
          var lif = ornek(g32, 32, x, y) * 0.6 + ornek(g16, 16, x * 0.35, y) * 0.4;
          p = 0.77 + lif * 0.36;
        }
        if (p < 0.35) p = 0.35; if (p > 1.15) p = 1.15;
        var k = (y * N + x) * 4;
        var b = Math.round(p * 255);
        d[k] = b; d[k + 1] = b; d[k + 2] = b; d[k + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    var tx2 = new T.CanvasTexture(c);
    tx2.wrapS = tx2.wrapT = T.RepeatWrapping;
    // bu dokular çarpandır: renk uzayı dönüşümü uygulanmaz (değer doğrudan çarpan)
    tx2.anisotropy = 4;
    return tx2;
  }

  // Arazi katman shader'ı (MeshStandardMaterial'a onBeforeCompile ile enjekte edilir)
  var SPLAT_FS = 'vec4 orSplat = clamp( vSplat, 0.0, 1.0 );\n'
    + 'float orTaban = clamp( 1.0 - ( orSplat.x + orSplat.y + orSplat.z + orSplat.w ), 0.0, 1.0 );\n'
    + 'vec2 orUv = vMapUv;\n'
    + 'vec3 orDetay = texture2D( map, orUv ).rgb * orTaban;\n'
    + 'orDetay += texture2D( uKar, orUv * 0.60 ).rgb * orSplat.x;\n'
    + 'orDetay += texture2D( uCamur, orUv * 0.50 ).rgb * orSplat.y;\n'
    + 'orDetay += texture2D( uKaya, orUv * 0.80 ).rgb * orSplat.z;\n'
    + 'orDetay += texture2D( uCimen, orUv * 1.60 ).rgb * orSplat.w;\n'
    + 'diffuseColor.rgb *= orDetay;\n';

  var SPLAT_ROUGH = 'float roughnessFactor = roughness;\n'
    + 'roughnessFactor = mix( roughnessFactor, 0.34, clamp( vSplat.y, 0.0, 1.0 ) * 0.85 );\n'
    + 'roughnessFactor = mix( roughnessFactor, 0.94, clamp( vSplat.x, 0.0, 1.0 ) * 0.60 );\n';

  function splatEkle(mat, dokular) {
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uKar = { value: dokular.kar };
      shader.uniforms.uCamur = { value: dokular.camur };
      shader.uniforms.uKaya = { value: dokular.kaya };
      shader.uniforms.uCimen = { value: dokular.cimen };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aSplat;\nvarying vec4 vSplat;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvSplat = aSplat;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vSplat;\nuniform sampler2D uKar;\nuniform sampler2D uCamur;\nuniform sampler2D uKaya;\nuniform sampler2D uCimen;')
        .replace('#include <map_fragment>', SPLAT_FS)
        .replace('#include <roughnessmap_fragment>', SPLAT_ROUGH);
    };
    mat.customProgramCacheKey = function () { return 'or-arazi-katman-v1'; };
    return mat;
  }

  function yuvarlakDokusu() {
    var c = kanvas(64, 64), g = c.getContext('2d');
    var grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.85)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    var t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  function damlaDokusu() {
    var c = kanvas(16, 64), g = c.getContext('2d');
    var grd = g.createLinearGradient(0, 0, 0, 64);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.5, 'rgba(230,240,255,0.9)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(6, 0, 4, 64);
    var t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  function isikDokusu() {
    var c = kanvas(128, 128), g = c.getContext('2d');
    var grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,236,190,1)');
    grd.addColorStop(0.25, 'rgba(255,214,140,0.55)');
    grd.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    var t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  function asfaltDokusu() {
    var c = kanvas(128, 128), g = c.getContext('2d');
    var im = g.createImageData(128, 128), d = im.data, s = 777;
    for (var i = 0; i < 128 * 128; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      var v = 215 + Math.floor((s / 4294967296) * 38);
      d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return doku(c, 1);
  }

  // Bina cephesi: koyu gövde + ışıklı/karanlık pencere ızgarası
  function cepheDokusu(ton, isikOran, tohum) {
    var c = kanvas(256, 512), g = c.getContext('2d');
    var s = tohum;
    function rnd() { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }
    g.fillStyle = ton;
    g.fillRect(0, 0, 256, 512);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (var f = 0; f < 8; f++) g.fillRect(0, f * 64 + 60, 256, 4);
    for (var f2 = 0; f2 < 8; f2++) {
      for (var w = 0; w < 6; w++) {
        var x = 12 + w * 41, y = f2 * 64 + 12;
        var r = rnd();
        if (r < isikOran) {
          var sicak = rnd();
          g.fillStyle = sicak < 0.75 ? '#ffd98a' : (sicak < 0.92 ? '#fff3cf' : '#9fd4ff');
        } else {
          g.fillStyle = rnd() < 0.5 ? '#101a2a' : '#152033';
        }
        g.fillRect(x, y, 26, 40);
        if (r < isikOran) {
          g.fillStyle = 'rgba(255,255,255,0.35)';
          g.fillRect(x + 2, y + 2, 10, 16);
        }
      }
    }
    var t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  function tabelaDokusu(metin, renk) {
    var c = kanvas(256, 64), g = c.getContext('2d');
    g.fillStyle = renk || '#f97316';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#111827';
    g.font = 'bold 34px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(metin, 128, 34);
    var t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  // ------------------------------------------------------------------ gökyüzü
  function gokYap(ayar, gunesYon) {
    var geo = new T.SphereGeometry(900, 24, 14);
    var mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: {
        ust: { value: new T.Color(ayar.gokUst) },
        ufuk: { value: new T.Color(ayar.gokUfuk) },
        gunesYon: { value: new T.Vector3(gunesYon[0], gunesYon[1], gunesYon[2]).normalize() },
        gunesRenk: { value: new T.Color(ayar.gunesRenk) },
        yildiz: { value: ayar.yildiz || 0 },
        bulut: { value: ayar.bulut === undefined ? 0.4 : ayar.bulut },
        bulutRenk: { value: new T.Color(ayar.bulutRenk === undefined ? 0xf0f4f8 : ayar.bulutRenk) },
        zaman: { value: 0 }
      },
      vertexShader: 'varying vec3 vYon; void main(){ vYon = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 ust; uniform vec3 ufuk; uniform vec3 gunesYon; uniform vec3 gunesRenk; uniform float yildiz; uniform float bulut; uniform vec3 bulutRenk; uniform float zaman; varying vec3 vYon;'
        + 'float hash31(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }'
        + 'float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }'
        + 'float vnoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);'
        + ' return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y); }'
        + 'float fbm3(vec2 p){ return 0.55 * vnoise(p) + 0.28 * vnoise(p * 2.07 + 4.3) + 0.17 * vnoise(p * 4.11 + 8.7); }'
        + 'void main(){ vec3 y = normalize(vYon); float h = clamp(y.y * 1.15, 0.0, 1.0);'
        + ' vec3 c = mix(ufuk, ust, pow(h, 0.55));'
        + ' float maske = 0.0;'
        + ' if (bulut > 0.001) {'
        + '   vec2 cp = y.xz / (max(y.y, 0.03) + 0.18) * 0.85 + vec2(zaman * 0.012, zaman * 0.007);'
        + '   float cl = fbm3(cp);'
        + '   maske = smoothstep(0.46, 0.78, cl) * smoothstep(0.0, 0.12, y.y) * bulut;'
        + '   c = mix(c, bulutRenk, maske * 0.9);'
        + ' }'
        + ' float g = max(dot(y, normalize(gunesYon)), 0.0);'
        + ' c += gunesRenk * (pow(g, 120.0) * 1.1 + pow(g, 10.0) * 0.22) * (1.0 - maske * 0.55);'
        + ' if (yildiz > 0.0) {'
        + '   vec3 q = y * 260.0; vec3 f = fract(q) - 0.5; float hh = hash31(floor(q));'
        + '   float b = step(0.993, hh) * (1.0 - smoothstep(0.02, 0.42, length(f)));'
        + '   c += vec3(0.85, 0.92, 1.0) * b * yildiz * (0.45 + 0.55 * fract(hh * 91.7)) * smoothstep(0.0, 0.08, y.y) * (1.0 - maske * 0.85);'
        + ' }'
        + ' gl_FragColor = vec4(c, 1.0); }'
    });
    var m = new T.Mesh(geo, mat);
    m.frustumCulled = false;
    return m;
  }

  function cevreDoku(renderer, ayar, gunesYon) {
    var pm = new T.PMREMGenerator(renderer);
    var s = new T.Scene();
    var gok = gokYap(ayar, gunesYon);
    gok.scale.setScalar(0.05);
    s.add(gok);
    // zemin: haritanın ortalama yüzey rengi (kar beyazı / çamur yeşili / şehir koyusu) → yansımalar doğru tonlanır
    var zemin = new T.Mesh(new T.CircleGeometry(70, 24), new T.MeshBasicMaterial({ color: ayar.zeminRenk === undefined ? ayar.sis : ayar.zeminRenk }));
    zemin.rotation.x = -Math.PI / 2;
    zemin.position.y = -3.5;
    s.add(zemin);
    // ufuk halesi: güneş yönünde sıcak bir ışık lekesi (boya/cam yansımalarında parıltı)
    var hale = new T.Mesh(new T.SphereGeometry(3.2, 8, 6), new T.MeshBasicMaterial({ color: ayar.gunesRenk }));
    var gy = new T.Vector3(gunesYon[0], gunesYon[1], gunesYon[2]).normalize();
    hale.position.set(gy.x * 34, gy.y * 34, gy.z * 34);
    s.add(hale);
    var rt = pm.fromScene(s, 0.03);
    pm.dispose();
    gok.geometry.dispose();
    gok.material.dispose();
    zemin.geometry.dispose();
    zemin.material.dispose();
    hale.geometry.dispose();
    hale.material.dispose();
    return rt;
  }

  // ------------------------------------------------------------------ arazi mesh'i
  function araziMesh(arazi, ayar) {
    var N = arazi.N;
    var geo = new T.PlaneGeometry(arazi.boyut, arazi.boyut, N - 1, N - 1);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var renk = new Float32Array(N * N * 3);
    var h = arazi.h, yz = arazi.yz, YUZEYLER = FZ.YUZEYLER, YZ = FZ.YUZEY;
    // katman ağırlıkları: x=kar, y=çamur, z=kaya/toprak, w=çimen (asfalt/kaldırım = taban)
    var splat = new Float32Array(N * N * 4);
    for (var k = 0; k < N * N; k++) {
      pos.setY(k, h[k]);
      var ix = k % N, iz = (k / N) | 0;
      var y = YUZEYLER[yz[k]];
      var c = y.renk;
      var x = ix * arazi.adim - arazi.yarim, z = iz * arazi.adim - arazi.yarim;
      var n = 0.86 + 0.28 * FZ.fbm(x * 0.05, z * 0.05, arazi.tohum + 3, 2);
      var r = c[0] * n, g = c[1] * n, b = c[2] * n;
      var eg = arazi.gridEgim(ix, iz);
      if (y.ad === 'kar' && eg > 0.5) {
        var t = Math.min(1, (eg - 0.5) * 2.2);
        r = r * (1 - t) + 0.42 * t; g = g * (1 - t) + 0.44 * t; b = b * (1 - t) + 0.47 * t;
      } else if (eg > 0.75) {
        r *= 0.72; g *= 0.72; b *= 0.72;
      }
      renk[k * 3] = r; renk[k * 3 + 1] = g; renk[k * 3 + 2] = b;
      var yzv = yz[k];
      var karW = (yzv === YZ.KAR || yzv === YZ.KAR_YOL) ? 1 : 0;
      var camurW = (yzv === YZ.CAMUR || yzv === YZ.SU) ? 1 : 0;
      var kayaW = (yzv === YZ.TOPRAK) ? 1 : 0;
      var cimenW = (yzv === YZ.CIMEN) ? 1 : 0;
      // kar üzerinde dik yamaç → kayaya kayar (görsel olarak çıplak taş)
      if (karW && eg > 0.5) {
        var kt = Math.min(1, (eg - 0.5) * 2.2);
        kayaW = kt; karW = 1 - kt;
      }
      splat[k * 4] = karW; splat[k * 4 + 1] = camurW; splat[k * 4 + 2] = kayaW; splat[k * 4 + 3] = cimenW;
    }
    // 1 geçiş yumuşatma → katman geçişleri keskin olmaz
    var splat2 = splat.slice();
    for (var iz2 = 1; iz2 < N - 1; iz2++) {
      for (var ix2 = 1; ix2 < N - 1; ix2++) {
        var i0 = iz2 * N + ix2;
        for (var ch = 0; ch < 4; ch++) {
          var toplam = splat[i0 * 4 + ch] * 4 + splat[(i0 - 1) * 4 + ch] + splat[(i0 + 1) * 4 + ch]
            + splat[(i0 - N) * 4 + ch] + splat[(i0 + N) * 4 + ch];
          splat2[i0 * 4 + ch] = toplam / 8;
        }
      }
    }
    geo.setAttribute('color', new T.BufferAttribute(renk, 3));
    geo.setAttribute('aSplat', new T.BufferAttribute(splat2, 4));
    geo.computeVertexNormals();
    var mat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: ayar.zeminPuruz, metalness: 0.02,
      map: detayDokusu(), normalMap: detayNormalDokusu(), normalScale: new T.Vector2(0.75, 0.75)
    });
    splatEkle(mat, {
      kar: katmanDokusu('kar', 101),
      camur: katmanDokusu('camur', 202),
      kaya: katmanDokusu('kaya', 303),
      cimen: katmanDokusu('cimen', 404)
    });
    var m = new T.Mesh(geo, mat);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    return m;
  }

  // ------------------------------------------------------------------ ağaçlar
  function agaclar(arazi, ayar) {
    var liste = arazi.nesneler.agac;
    if (!liste.length) return null;
    var govdeGeo = new T.CylinderGeometry(0.13, 0.24, 1.9, 6);
    govdeGeo.translate(0, 0.95, 0);
    var tepeGeo = new T.ConeGeometry(1.55, 2.9, 7);
    tepeGeo.translate(0, 2.9, 0);
    var tepe2Geo = new T.ConeGeometry(1.05, 2.3, 7);
    tepe2Geo.translate(0, 4.7, 0);

    var govdeMat = new T.MeshStandardMaterial({ color: 0x4a3527, roughness: 0.95 });
    var tepeMat = new T.MeshStandardMaterial({ color: ayar.agacRenk, roughness: 0.9, flatShading: true });

    var gG = new T.InstancedMesh(govdeGeo, govdeMat, liste.length);
    var gT = new T.InstancedMesh(tepeGeo, tepeMat, liste.length);
    var gT2 = new T.InstancedMesh(tepe2Geo, tepeMat, liste.length);
    gG.castShadow = false; gT.castShadow = true; gT2.castShadow = true;
    // karlı haritada tepelerin üstüne kar şapkası
    var gK = null;
    if (ayar.agacKar) {
      var karGeo = new T.ConeGeometry(0.70, 1.40, 7);
      karGeo.translate(0, 5.18, 0);
      var karMat = new T.MeshStandardMaterial({ color: 0xf3f8fe, roughness: 0.82, flatShading: true });
      gK = new T.InstancedMesh(karGeo, karMat, liste.length);
      gK.castShadow = false;
    }

    var m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3();
    var rnd = FZ.karistir;
    for (var i = 0; i < liste.length; i++) {
      var o = liste[i];
      var y = arazi.yukseklik(o.x, o.z);
      p.set(o.x, y - 0.15, o.z);
      var aci = rnd(i, arazi.tohum, 7) * Math.PI * 2;
      q.setFromAxisAngle(new T.Vector3(0, 1, 0), aci);
      var ol = o.s;
      s.set(ol, ol * (0.85 + rnd(i, arazi.tohum, 11) * 0.4), ol);
      m.compose(p, q, s);
      gG.setMatrixAt(i, m); gT.setMatrixAt(i, m); gT2.setMatrixAt(i, m);
      if (gK) gK.setMatrixAt(i, m);
    }
    gG.instanceMatrix.needsUpdate = true; gT.instanceMatrix.needsUpdate = true; gT2.instanceMatrix.needsUpdate = true;
    var grup = new T.Group();
    grup.add(gG, gT, gT2);
    if (gK) { gK.instanceMatrix.needsUpdate = true; grup.add(gK); }
    return grup;
  }

  function kayalar(arazi, ayar) {
    var liste = arazi.nesneler.kaya;
    if (!liste.length) return null;
    var geo = new T.IcosahedronGeometry(1, 0);
    var mat = new T.MeshStandardMaterial({ color: ayar.kayaRenk, roughness: 0.95, flatShading: true });
    var im = new T.InstancedMesh(geo, mat, liste.length);
    im.castShadow = true; im.receiveShadow = true;
    var m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3();
    var e = new T.Euler();
    var rnd = FZ.karistir;
    for (var i = 0; i < liste.length; i++) {
      var o = liste[i];
      var y = arazi.yukseklik(o.x, o.z);
      p.set(o.x, y + o.s * 0.25, o.z);
      e.set(rnd(i, 3, 5) * 3.1, rnd(i, 5, 7) * 6.2, rnd(i, 7, 9) * 3.1);
      q.setFromEuler(e);
      s.set(o.s, o.s * (0.55 + rnd(i, 1, 2) * 0.5), o.s);
      m.compose(p, q, s);
      im.setMatrixAt(i, m);
    }
    im.instanceMatrix.needsUpdate = true;
    return im;
  }

  // ------------------------------------------------------------------ şehir
  function sehirKur(sahne, arazi, ayar, kalite) {
    var tipler = [
      cepheDokusu('#273142', 0.34, 101),
      cepheDokusu('#3a3440', 0.42, 202),
      cepheDokusu('#1f2a3a', 0.28, 303)
    ];
    var cati = new T.MeshBasicMaterial({ color: 0x12161d });
    var binalar = arazi.nesneler.bina;
    var gruplar = [[], [], []];
    for (var i = 0; i < binalar.length; i++) {
      var b = binalar[i];
      if (b.tip === 'kulube') continue;
      gruplar[b.tip % 3].push(b);
    }
    var boxGeo = new T.BoxGeometry(1, 1, 1);
    boxGeo.translate(0, 0.5, 0);
    var grup = new T.Group();
    for (var t = 0; t < 3; t++) {
      var liste = gruplar[t];
      if (!liste.length) continue;
      var yan;
      if (ayar.cephe === 'gece') {
        // gece: cephe karanlık, yalnız pencereler (emissive) parlar
        yan = new T.MeshStandardMaterial({
          map: tipler[t], color: 0x2e3340, roughness: 0.92, metalness: 0.05,
          emissive: 0xffffff, emissiveMap: tipler[t], emissiveIntensity: 1.05
        });
      } else {
        yan = new T.MeshBasicMaterial({ map: tipler[t] });
        if (ayar.cephe === 'gunduz') yan.color.set(0xd8e2ee);
      }
      var mats = [yan, yan, cati, cati, yan, yan];
      var im = new T.InstancedMesh(boxGeo, mats, liste.length);
      var m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3();
      for (var j = 0; j < liste.length; j++) {
        var bj = liste[j];
        p.set(bj.x, 0, bj.z);
        s.set(bj.hx * 2, bj.h, bj.hz * 2);
        m.compose(p, q, s);
        im.setMatrixAt(j, m);
      }
      im.instanceMatrix.needsUpdate = true;
      grup.add(im);
    }

    // yollar
    var asfalt = asfaltDokusu();
    asfalt.repeat.set(60, 2);
    var asfaltMat = new T.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.82, metalness: 0.05, map: asfalt });
    var yolGrubu = new T.Group();
    var uzunluk = 576, genislik = 16;
    for (var k = -4; k <= 4; k++) {
      var yat = new T.Mesh(new T.PlaneGeometry(uzunluk, genislik), asfaltMat);
      yat.rotation.x = -Math.PI / 2;
      yat.position.set(0, 0.03, k * 64);
      yat.receiveShadow = true;
      yolGrubu.add(yat);
      var dus = new T.Mesh(new T.PlaneGeometry(genislik, uzunluk), asfaltMat);
      dus.rotation.x = -Math.PI / 2;
      dus.position.set(k * 64, 0.05, 0);
      dus.receiveShadow = true;
      yolGrubu.add(dus);
    }
    // şerit çizgileri
    var cizgiMat = new T.MeshBasicMaterial({ color: 0xd8d8d8 });
    var sariMat = new T.MeshBasicMaterial({ color: 0xd9a53a });
    var cizgiGeo = new T.BoxGeometry(3.2, 0.02, 0.22);
    var sariGeo = new T.BoxGeometry(3.2, 0.02, 0.28);
    var cizgiler = [], sariCizgiler = [];
    for (var g = -4; g <= 4; g++) {
      for (var c = -280; c < 280; c += 8) {
        cizgiler.push([c, g * 64 + 4.0, 0]); cizgiler.push([c, g * 64 - 4.0, 0]);
        cizgiler.push([g * 64 + 4.0, c, 1]); cizgiler.push([g * 64 - 4.0, c, 1]);
      }
      for (var c2 = -280; c2 < 280; c2 += 14) {
        if (Math.abs(Math.round(c2 / 64) * 64 - c2) < 10) continue;
        sariCizgiler.push([c2, g * 64, 0]);
        sariCizgiler.push([g * 64, c2, 1]);
      }
    }
    function instCizgi(geo, mat, liste2, y) {
      if (!liste2.length) return null;
      var im2 = new T.InstancedMesh(geo, mat, liste2.length);
      var m2 = new T.Matrix4(), q2 = new T.Quaternion(), p2 = new T.Vector3(), s2 = new T.Vector3(1, 1, 1);
      var qd = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2);
      for (var i2 = 0; i2 < liste2.length; i2++) {
        var o = liste2[i2];
        p2.set(o[0], y, o[1]);
        m2.compose(p2, o[2] === 1 ? qd : q2, s2);
        im2.setMatrixAt(i2, m2);
      }
      im2.instanceMatrix.needsUpdate = true;
      return im2;
    }
    var i1 = instCizgi(cizgiGeo, cizgiMat, cizgiler, 0.09);
    var i2 = instCizgi(sariGeo, sariMat, sariCizgiler, 0.08);
    if (i1) yolGrubu.add(i1);
    if (i2) yolGrubu.add(i2);

    // kaldırımlar
    var kaldirimMat = new T.MeshStandardMaterial({ color: 0x6d7278, roughness: 0.9 });
    var kaldirimGeo = new T.BoxGeometry(1, 0.22, 1);
    var kenarlar = [];
    for (var bx = 0; bx < 8; bx++) {
      for (var bz = 0; bz < 8; bz++) {
        var x0 = -256 + bx * 64, z0 = -256 + bz * 64;
        kenarlar.push([x0 + 32, z0 - 10.5, 42, 3]);
        kenarlar.push([x0 + 32, z0 + 53.5 + 0, 42, 3]);
        kenarlar.push([x0 - 10.5, z0 + 32, 3, 42]);
        kenarlar.push([x0 + 53.5, z0 + 32, 3, 42]);
      }
    }
    var imK = new T.InstancedMesh(kaldirimGeo, kaldirimMat, kenarlar.length);
    {
      var mk = new T.Matrix4(), qk = new T.Quaternion(), pk = new T.Vector3(), sk = new T.Vector3();
      for (var kk = 0; kk < kenarlar.length; kk++) {
        var e = kenarlar[kk];
        pk.set(e[0], 0.11, e[1]); sk.set(e[2], 1, e[3]);
        mk.compose(pk, qk, sk);
        imK.setMatrixAt(kk, mk);
      }
      imK.instanceMatrix.needsUpdate = true;
      imK.receiveShadow = true;
    }
    yolGrubu.add(imK);

    // sokak lambaları
    var direkGeo = new T.CylinderGeometry(0.09, 0.14, 7, 6);
    direkGeo.translate(0, 3.5, 0);
    var direkMat = new T.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.7, metalness: 0.5 });
    var lambaGeo = new T.SphereGeometry(0.24, 8, 6);
    var lambaMat = new T.MeshBasicMaterial({ color: 0xffe2a8 });
    var lambaYer = [];
    for (var lx = -4; lx <= 4; lx++) for (var lz = -4; lz <= 4; lz++) {
      lambaYer.push([lx * 64 + 9.6, lz * 64 + 9.6]);
      lambaYer.push([lx * 64 - 9.6, lz * 64 - 9.6]);
    }
    var imD = new T.InstancedMesh(direkGeo, direkMat, lambaYer.length);
    var imL = new T.InstancedMesh(lambaGeo, lambaMat, lambaYer.length);
    var ml = new T.Matrix4(), ql = new T.Quaternion(), pl = new T.Vector3(), sl = new T.Vector3(1, 1, 1);
    for (var li = 0; li < lambaYer.length; li++) {
      pl.set(lambaYer[li][0], 0, lambaYer[li][1]);
      ml.compose(pl, ql, sl); imD.setMatrixAt(li, ml);
      pl.set(lambaYer[li][0], 7.1, lambaYer[li][1]);
      ml.compose(pl, ql, sl); imL.setMatrixAt(li, ml);
    }
    imD.instanceMatrix.needsUpdate = true; imL.instanceMatrix.needsUpdate = true;
    yolGrubu.add(imD, imL);

    var haleGeo = new T.BufferGeometry();
    var hp = new Float32Array(lambaYer.length * 3);
    for (var hi = 0; hi < lambaYer.length; hi++) {
      hp[hi * 3] = lambaYer[hi][0]; hp[hi * 3 + 1] = 7.1; hp[hi * 3 + 2] = lambaYer[hi][1];
    }
    haleGeo.setAttribute('position', new T.BufferAttribute(hp, 3));
    var haleMat = new T.PointsMaterial({
      map: isikDokusu(), size: 9, sizeAttenuation: true, transparent: true,
      blending: T.AdditiveBlending, depthWrite: false,
      opacity: ayar.hale === undefined ? 0.85 : ayar.hale, color: 0xffd9a0
    });
    var hale = new T.Points(haleGeo, haleMat);
    hale.frustumCulled = false;
    yolGrubu.add(hale);

    grup.add(yolGrubu);
    return grup;
  }

  function kulubeler(arazi) {
    var liste = arazi.nesneler.bina.filter(function (b) { return b.tip === 'kulube'; });
    if (!liste.length) return null;
    var grup = new T.Group();
    var duvarMat = new T.MeshStandardMaterial({ color: 0x5b4030, roughness: 0.9 });
    var catiMat = new T.MeshStandardMaterial({ color: 0xdde6ee, roughness: 0.7 });
    for (var i = 0; i < liste.length; i++) {
      var b = liste[i];
      var y = arazi.yukseklik(b.x, b.z);
      var g = new T.Group();
      var govde = new T.Mesh(new T.BoxGeometry(b.hx * 2, b.h, b.hz * 2), duvarMat);
      govde.position.y = b.h / 2;
      govde.castShadow = true; govde.receiveShadow = true;
      var cati = new T.Mesh(new T.ConeGeometry(Math.max(b.hx, b.hz) * 1.55, 2.2, 4), catiMat);
      cati.position.y = b.h + 1.1;
      cati.rotation.y = Math.PI / 4;
      cati.castShadow = true;
      g.add(govde, cati);
      g.position.set(b.x, y, b.z);
      g.rotation.y = b.aci ? -b.aci + Math.PI / 2 : 0;
      grup.add(g);
    }
    return grup;
  }

  // ------------------------------------------------------------------ yol şeridi (kar/çamur)
  function yolDokusu(ayar) {
    var c = kanvas(128, 256), g = c.getContext('2d');
    var s = 31337;
    function rnd() { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }
    var kar = ayar.yolTipi !== 'camur';
    g.clearRect(0, 0, 128, 256);
    var grd = g.createLinearGradient(0, 0, 128, 0);
    if (kar) {
      grd.addColorStop(0.00, 'rgba(220,230,242,0)');
      grd.addColorStop(0.10, 'rgba(210,222,236,0.45)');
      grd.addColorStop(0.24, 'rgba(146,164,188,0.85)');
      grd.addColorStop(0.34, 'rgba(196,210,228,0.88)');
      grd.addColorStop(0.50, 'rgba(228,237,247,0.90)');
      grd.addColorStop(0.66, 'rgba(196,210,228,0.88)');
      grd.addColorStop(0.76, 'rgba(146,164,188,0.85)');
      grd.addColorStop(0.90, 'rgba(210,222,236,0.45)');
      grd.addColorStop(1.00, 'rgba(220,230,242,0)');
    } else {
      grd.addColorStop(0.00, 'rgba(58,42,28,0)');
      grd.addColorStop(0.12, 'rgba(62,45,30,0.55)');
      grd.addColorStop(0.28, 'rgba(38,26,17,0.92)');
      grd.addColorStop(0.50, 'rgba(74,54,36,0.92)');
      grd.addColorStop(0.72, 'rgba(38,26,17,0.92)');
      grd.addColorStop(0.88, 'rgba(62,45,30,0.55)');
      grd.addColorStop(1.00, 'rgba(58,42,28,0)');
    }
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 256);
    // ince doku çizgileri
    for (var i = 0; i < 260; i++) {
      var x = rnd() * 128, y = rnd() * 256, l = 6 + rnd() * 30;
      g.fillStyle = kar
        ? (rnd() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(120,140,164,0.10)')
        : (rnd() < 0.5 ? 'rgba(20,12,6,0.18)' : 'rgba(120,92,60,0.14)');
      g.fillRect(x, y, 1 + rnd() * 2, l);
    }
    // lastik diş izleri
    for (var r = 0; r < 2; r++) {
      var cx = r === 0 ? 38 : 90;
      for (var y2 = 0; y2 < 256; y2 += 8) {
        g.fillStyle = kar ? 'rgba(255,255,255,0.22)' : 'rgba(14,9,4,0.34)';
        g.fillRect(cx - 7, y2 + (rnd() * 3 | 0), 14, 2);
      }
    }
    var t = new T.CanvasTexture(c);
    t.wrapS = T.ClampToEdgeWrapping;
    t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function yolSerit(arazi, ayar) {
    var yol = arazi.yol;
    if (!yol || yol.length < 3) return null;
    var n = yol.length, gen = 5.2;
    var pos = [], uv = [], idx = [];
    var uzunluk = 0, onceki = null;
    for (var i = 0; i <= n; i++) {
      var a = yol[i % n], b = yol[(i + 1) % n], o = yol[(i - 1 + n) % n];
      var dx = b[0] - o[0], dz = b[1] - o[1];
      var l = Math.sqrt(dx * dx + dz * dz) || 1;
      dx /= l; dz /= l;
      var nx = -dz, nz = dx;
      var x = a[0], z = a[1];
      if (onceki) uzunluk += Math.hypot(x - onceki[0], z - onceki[1]);
      onceki = [x, z];
      var solx = x + nx * gen / 2, solz = z + nz * gen / 2;
      var sagx = x - nx * gen / 2, sagz = z - nz * gen / 2;
      pos.push(solx, arazi.yukseklik(solx, solz) + 0.07, solz);
      pos.push(sagx, arazi.yukseklik(sagx, sagz) + 0.07, sagz);
      uv.push(0, uzunluk / 9);
      uv.push(1, uzunluk / 9);
    }
    for (var j = 0; j < n; j++) {
      var k = j * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    var mat = new T.MeshStandardMaterial({
      map: yolDokusu(ayar), transparent: true, roughness: 0.88, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    var m = new T.Mesh(geo, mat);
    m.receiveShadow = true;
    return m;
  }

  // ------------------------------------------------------------------ uzak dağ silüeti
  function daglar(arazi, ayar) {
    if (!ayar.dag) return null;
    var rnd = FZ.karistir;
    var adet = 42;
    var geo = new T.ConeGeometry(1, 1, 5, 1);
    geo.translate(0, 0.5, 0);
    var sis = new T.Color(ayar.sis);
    var taban = new T.Color(ayar.dagRenk).lerp(sis, 0.62);
    var karLeke = new T.Color(0xffffff).lerp(sis, 0.42);
    var mat = new T.MeshStandardMaterial({ color: taban.getHex(), roughness: 1, metalness: 0, flatShading: true, fog: false });
    var matKar = new T.MeshStandardMaterial({ color: karLeke.getHex(), roughness: 1, metalness: 0, flatShading: true, fog: false });
    var im = new T.InstancedMesh(geo, mat, adet);
    var imKar = ayar.agacKar ? new T.InstancedMesh(geo, matKar, adet) : null;
    var m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3();
    var q0 = new T.Quaternion();
    for (var i = 0; i < adet; i++) {
      var aci = (i / adet) * Math.PI * 2 + rnd(i, arazi.tohum, 3) * 0.14;
      var r = 520 + rnd(i, arazi.tohum, 5) * 110;
      var h = 85 + rnd(i, arazi.tohum, 7) * 120;
      var gr = 80 + rnd(i, arazi.tohum, 9) * 70;
      p.set(Math.cos(aci) * r, -28, Math.sin(aci) * r);
      q.setFromAxisAngle(new T.Vector3(0, 1, 0), rnd(i, arazi.tohum, 11) * 6.28);
      s.set(gr, h, gr);
      m.compose(p, q, s);
      im.setMatrixAt(i, m);
      if (imKar) {
        // kar başlığı: aynı dağın üst %30'u
        s.set(gr * 0.34, h * 0.34, gr * 0.34);
        p.set(Math.cos(aci) * r, -28 + h * 0.66, Math.sin(aci) * r);
        m.compose(p, q, s);
        imKar.setMatrixAt(i, m);
      }
    }
    im.instanceMatrix.needsUpdate = true;
    var grup = new T.Group();
    grup.add(im);
    if (imKar) { imKar.instanceMatrix.needsUpdate = true; grup.add(imKar); }
    return grup;
  }

  // ------------------------------------------------------------------ kapılar
  function kapilar(arazi, sahne) {
    var grup = new T.Group();
    var direkGeo = new T.CylinderGeometry(0.11, 0.14, 5.2, 7);
    var direkMat = new T.MeshStandardMaterial({ color: 0x222222, roughness: 0.6, metalness: 0.4 });
    var bayrakMat = new T.MeshBasicMaterial({ color: 0xf97316, side: T.DoubleSide });
    var isikMat = new T.MeshBasicMaterial({
      color: 0xffa63d, transparent: true, opacity: 0.32, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide
    });
    var liste = [];
    for (var i = 0; i < arazi.kapilar.length; i++) {
      var k = arazi.kapilar[i];
      var y = arazi.yukseklik(k.x, k.z);
      var g = new T.Group();
      var yar = k.r * 0.62;
      var dx = Math.cos(k.aci), dz = -Math.sin(k.aci);
      for (var s = -1; s <= 1; s += 2) {
        var d = new T.Mesh(direkGeo, direkMat);
        d.position.set(dx * yar * s, 2.6, dz * yar * s);
        d.castShadow = true;
        g.add(d);
        var bayrak = new T.Mesh(new T.PlaneGeometry(1.3, 0.8), bayrakMat);
        bayrak.position.set(dx * yar * s + dx * 0.7 * s, 4.9, dz * yar * s + dz * 0.7 * s);
        bayrak.rotation.y = k.aci + Math.PI / 2;
        g.add(bayrak);
      }
      var sutun = new T.Mesh(new T.CylinderGeometry(0.9, 1.4, 46, 10, 1, true), isikMat);
      sutun.position.y = 23;
      g.add(sutun);
      // tabela: iki yüz (ön/arka) — hangi taraftan bakılırsa bakılsın yazı düz okunur
      var tabelaD = tabelaDokusu('KAPI ' + (i + 1));
      var tabelaM = new T.MeshBasicMaterial({ map: tabelaD, transparent: true });
      var ty = 5.9, tdx = Math.cos(k.aci), tdz = -Math.sin(k.aci);
      for (var ys = -1; ys <= 1; ys += 2) {
        var yazi = new T.Mesh(new T.PlaneGeometry(4.2, 1.05), tabelaM);
        yazi.position.set(tdx * 0.04 * ys, ty, tdz * 0.04 * ys);
        yazi.rotation.y = k.aci + Math.PI / 2 * ys;
        g.add(yazi);
      }
      g.position.set(k.x, y, k.z);
      grup.add(g);
      liste.push({ grup: g, sutun: sutun });
    }
    sahne.add(grup);
    return liste;
  }

  // ------------------------------------------------------------------ yağış
  function yagis(sahne, adet, ayar) {
    if (!adet) return null;
    var geo = new T.BufferGeometry();
    var p = new Float32Array(adet * 3);
    for (var i = 0; i < adet; i++) {
      p[i * 3] = (Math.random() * 2 - 1) * 45;
      p[i * 3 + 1] = Math.random() * 34;
      p[i * 3 + 2] = (Math.random() * 2 - 1) * 45;
    }
    geo.setAttribute('position', new T.BufferAttribute(p, 3));
    var kar = ayar.kar > 0;
    var mat = new T.PointsMaterial({
      color: kar ? 0xffffff : 0xbcd0e6,
      size: kar ? 0.34 : 0.5,
      map: kar ? yuvarlakDokusu() : damlaDokusu(),
      transparent: true,
      opacity: kar ? 0.92 : 0.5,
      depthWrite: false,
      sizeAttenuation: true
    });
    var m = new T.Points(geo, mat);
    m.frustumCulled = false;
    sahne.add(m);
    return { noktalar: m, konum: geo.attributes.position, kar: kar, adet: adet };
  }

  // ------------------------------------------------------------------ kalite / gölge
  function golgeBoyut(kalite) {
    return kalite >= 2 ? 2048 : (kalite === 1 ? 1024 : 512);
  }

  /** Grafik kalitesini çalışan sahneye anında uygula (gölge haritası + yağış yoğunluğu). */
  function kaliteUygula(d, kalite) {
    if (!d || !d.gunes) return;
    var gb = golgeBoyut(kalite);
    var sh = d.gunes.shadow;
    if (sh.mapSize.x !== gb) {
      sh.mapSize.set(gb, gb);
      if (sh.map) { try { sh.map.dispose(); } catch (e) { } sh.map = null; }
    }
    var oran = kalite >= 2 ? 1 : (kalite === 1 ? 0.7 : 0.4);
    if (d.kar && d.kar.noktalar && d.kar.noktalar.geometry) {
      d.kar.noktalar.geometry.setDrawRange(0, Math.max(1, Math.floor(d.kar.adet * oran)));
    }
    if (d.yagmur && d.yagmur.noktalar && d.yagmur.noktalar.geometry) {
      d.yagmur.noktalar.geometry.setDrawRange(0, Math.max(1, Math.floor(d.yagmur.adet * oran)));
    }
  }

  // ------------------------------------------------------------------ kur
  function kur(renderer, arazi, kalite, zaman) {
    var harita = arazi.harita;
    var zamanAd = zaman || VARSAYILAN_ZAMAN[harita] || 'gunduz';
    var ayar = zamanAyar(harita, zamanAd);
    var sahne = new T.Scene();
    sahne.fog = new T.Fog(ayar.sis, ayar.sisYakin, ayar.sisUzak);
    sahne.background = new T.Color(ayar.sis);

    var gok = gokYap(ayar, ayar.gunesYon);
    sahne.add(gok);
    var env = cevreDoku(renderer, ayar, ayar.gunesYon);
    sahne.environment = env.texture;

    var hemi = new T.HemisphereLight(ayar.hemiGok, ayar.hemiZemin, ayar.hemiGuc);
    sahne.add(hemi);

    var gunes = new T.DirectionalLight(ayar.gunesRenk, ayar.gunesGuc);
    gunes.castShadow = true;
    var gb = golgeBoyut(kalite);
    gunes.shadow.mapSize.set(gb, gb);
    var sc = gunes.shadow.camera;
    sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 1; sc.far = 320;
    sc.updateProjectionMatrix();          // sınırlar ancak bununla etkin olur (yoksa ±5 m kalır)
    gunes.shadow.bias = -0.0005;
    gunes.shadow.normalBias = 0.05;
    sahne.add(gunes);
    sahne.add(gunes.target);

    var zemin = araziMesh(arazi, ayar);
    sahne.add(zemin);

    if (ayar.su && arazi.suSeviye > -900) {
      var suMat = new T.MeshStandardMaterial({
        color: 0x24312f, roughness: 0.06, metalness: 0.55,
        transparent: true, opacity: 0.88
      });
      var su = new T.Mesh(new T.PlaneGeometry(arazi.boyut, arazi.boyut), suMat);
      su.rotation.x = -Math.PI / 2;
      su.position.y = arazi.suSeviye;
      sahne.add(su);
    }

    var agac = agaclar(arazi, ayar);
    if (agac) sahne.add(agac);
    var kaya = kayalar(arazi, ayar);
    if (kaya) sahne.add(kaya);
    if (ayar.yolTipi) {
      var serit = yolSerit(arazi, ayar);
      if (serit) sahne.add(serit);
    }
    var dag = daglar(arazi, ayar);
    if (dag) sahne.add(dag);
    if (harita === 'sehir') sahne.add(sehirKur(sahne, arazi, ayar, kalite));
    else {
      var kul = kulubeler(arazi);
      if (kul) sahne.add(kul);
    }

    var kapi = kapilar(arazi, sahne);
    var yag = yagis(sahne, ayar.kar, ayar);
    var yag2 = ayar.yagmur ? yagis(sahne, ayar.yagmur, { kar: 0 }) : null;

    var gy = new T.Vector3(ayar.gunesYon[0], ayar.gunesYon[1], ayar.gunesYon[2]).normalize();

    var d = {
      harita: harita, ayar: ayar, zamanAd: zamanAd, sahne: sahne, gok: gok, gunes: gunes, hemi: hemi,
      zemin: zemin, env: env, kar: yag, yagmur: yag2, kapilar: kapi, gunesYon: gy,
      zaman: 0
    };
    kaliteUygula(d, kalite);
    gunesTasi(d, arazi.baslangic.x, 0, arazi.baslangic.z);
    return d;
  }

  function gunesTasi(d, x, y, z) {
    var g = d.gunes, gy = d.gunesYon;
    g.target.position.set(x, y, z);
    g.target.updateMatrixWorld();
    g.position.set(x + gy.x * 140, y + gy.y * 140, z + gy.z * 140);
  }

  /** Kapı işaretlerini güncelle: sıradaki kapının ışık sütunu yanar. */
  function kapiVurgula(d, sira) {
    var l = d.kapilar;
    for (var i = 0; i < l.length; i++) {
      l[i].sutun.visible = (i === sira);
    }
  }

  function guncelle(d, kamera, dt) {
    d.zaman += dt;
    d.gok.position.copy(kamera.position);
    d.gok.position.y = 0;
    if (d.gok.material && d.gok.material.uniforms && d.gok.material.uniforms.zaman) {
      d.gok.material.uniforms.zaman.value = d.zaman;
    }
    var cx = kamera.position.x, cy = kamera.position.y, cz = kamera.position.z;
    ruzgar(d.kar, cx, cy, cz, dt, false, d.zaman);
    ruzgar(d.yagmur, cx, cy, cz, dt, true, d.zaman);
  }

  function ruzgar(y, cx, cy, cz, dt, yagmur, zaman) {
    if (!y) return;
    var p = y.konum, n = y.adet, a = p.array;
    var hiz = yagmur ? 26 : 1.7;
    for (var i = 0; i < n; i++) {
      var k = i * 3;
      a[k + 1] -= hiz * dt;
      if (yagmur) a[k] += 2.2 * dt;
      else a[k] += Math.sin((zaman + i) * 1.3) * 0.5 * dt;
      if (a[k] - cx > 45) a[k] -= 90; else if (a[k] - cx < -45) a[k] += 90;
      if (a[k + 2] - cz > 45) a[k + 2] -= 90; else if (a[k + 2] - cz < -45) a[k + 2] += 90;
      if (a[k + 1] < cy - 12) a[k + 1] += 34 + (yagmur ? 8 : 4);
      else if (a[k + 1] > cy + 30) a[k + 1] -= 34;
    }
    p.needsUpdate = true;
  }

  function yokEt(d) {
    try {
      d.sahne.traverse(function (o) {
        if (o.userData && o.userData.paylas) return;
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
          else { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
        }
      });
      if (d.env) d.env.dispose();
      if (d.gok) { d.gok.geometry.dispose(); d.gok.material.dispose(); }
    } catch (e) { }
  }

  // ------------------------------------------------------------------ minimap çizimi (bir kez)
  var MINI_RENK = [
    [72, 76, 84],
    [236, 242, 250],
    [120, 84, 54],
    [46, 76, 96],
    [138, 112, 82],
    [92, 128, 76],
    [168, 170, 176],
    [212, 222, 236]
  ];

  function miniCiz(arazi, boyut) {
    var c = kanvas(boyut, boyut), g = c.getContext('2d');
    var N = arazi.N, k = boyut / N;
    for (var iz = 0; iz < N; iz++) {
      for (var ix = 0; ix < N; ix++) {
        var yz = arazi.yz[iz * N + ix];
        var r = MINI_RENK[yz] || MINI_RENK[0];
        g.fillStyle = 'rgb(' + r[0] + ',' + r[1] + ',' + r[2] + ')';
        g.fillRect(ix * k, iz * k, Math.ceil(k), Math.ceil(k));
      }
    }
    g.fillStyle = 'rgba(20,24,32,0.85)';
    for (var i = 0; i < arazi.nesneler.bina.length; i++) {
      var b = arazi.nesneler.bina[i];
      if (b.tip === 'kulube') continue;
      var x = (b.x - b.hx + arazi.yarim) / arazi.boyut * boyut;
      var z = (b.z - b.hz + arazi.yarim) / arazi.boyut * boyut;
      g.fillRect(x, z, b.hx * 2 / arazi.boyut * boyut, b.hz * 2 / arazi.boyut * boyut);
    }
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = Math.max(1, boyut / 120);
    g.beginPath();
    for (var p = 0; p < arazi.yol.length; p++) {
      var px = (arazi.yol[p][0] + arazi.yarim) / arazi.boyut * boyut;
      var pz = (arazi.yol[p][1] + arazi.yarim) / arazi.boyut * boyut;
      if (p === 0) g.moveTo(px, pz); else g.lineTo(px, pz);
    }
    g.closePath();
    g.stroke();
    return c;
  }

  return {
    AYARLAR: AYARLAR,
    ZAMANLAR: ZAMANLAR,
    VARSAYILAN_ZAMAN: VARSAYILAN_ZAMAN,
    zamanAyar: zamanAyar,
    kur: kur,
    kaliteUygula: kaliteUygula,
    guncelle: guncelle,
    gunesTasi: gunesTasi,
    kapiVurgula: kapiVurgula,
    yokEt: yokEt,
    miniCiz: miniCiz,
    isikDokusu: isikDokusu,
    yuvarlakDokusu: yuvarlakDokusu
  };
})();
