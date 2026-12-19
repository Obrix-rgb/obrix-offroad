/* efekt.js — teker izleri (kar/çamur izi) + parçacıklar (kar tozu, çamur sıçraması, egzoz dumanı) */
var EF = (function () {
  'use strict';
  var T = window.THREE;

  var izMax = 900;          // dörtgen sayısı (halka tampon)
  var izSira = 0;
  var izMesh = null, izPos = null, izRenk = null;

  function izBaslat(sahne) {
    if (izMesh) { sahne.add(izMesh); return; }
    var geo = new T.BufferGeometry();
    var pos = new Float32Array(izMax * 4 * 3);
    var renk = new Float32Array(izMax * 4 * 3);
    var idx = new Uint32Array(izMax * 6);
    for (var i = 0; i < izMax; i++) {
      idx[i * 6] = i * 4; idx[i * 6 + 1] = i * 4 + 1; idx[i * 6 + 2] = i * 4 + 2;
      idx[i * 6 + 3] = i * 4; idx[i * 6 + 4] = i * 4 + 2; idx[i * 6 + 5] = i * 4 + 3;
    }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.BufferAttribute(renk, 3));
    geo.setIndex(new T.BufferAttribute(idx, 1));
    var mat = new T.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide
    });
    izMesh = new T.Mesh(geo, mat);
    izMesh.frustumCulled = false;
    izMesh.userData.paylas = true;
    izPos = geo.attributes.position;
    izRenk = geo.attributes.color;
    izSira = 0;
    sahne.add(izMesh);
  }

  var IZ_RENK = {
    1: [0.52, 0.57, 0.66],   // kar izi
    2: [0.13, 0.09, 0.06],   // çamur izi
    3: [0.10, 0.085, 0.07]   // su/batak izi
  };

  /** p0 → p1 arası teker izi dörtgeni ekle. */
  function izEkle(x0, y0, z0, x1, y1, z1, genislik, tip) {
    if (!izMesh) return;
    var dx = x1 - x0, dz = z1 - z0;
    var l = Math.sqrt(dx * dx + dz * dz);
    if (l < 0.05) return;
    var nx = -dz / l * genislik * 0.5, nz = dx / l * genislik * 0.5;
    var i = izSira; izSira = (izSira + 1) % izMax;
    var b = i * 12;
    izPos.array[b] = x0 - nx; izPos.array[b + 1] = y0; izPos.array[b + 2] = z0 - nz;
    izPos.array[b + 3] = x0 + nx; izPos.array[b + 4] = y0; izPos.array[b + 5] = z0 + nz;
    izPos.array[b + 6] = x1 + nx; izPos.array[b + 7] = y1; izPos.array[b + 8] = z1 + nz;
    izPos.array[b + 9] = x1 - nx; izPos.array[b + 10] = y1; izPos.array[b + 11] = z1 - nz;
    var c = IZ_RENK[tip] || IZ_RENK[2];
    for (var k = 0; k < 4; k++) {
      izRenk.array[b + k * 3] = c[0]; izRenk.array[b + k * 3 + 1] = c[1]; izRenk.array[b + k * 3 + 2] = c[2];
    }
    izPos.needsUpdate = true;
    izRenk.needsUpdate = true;
  }

  // ------------------------------------------------------------------ parçacıklar
  var pMax = 480, pMesh = null, pPos = null, pRenk = null;
  var pVeri = null; // {vx,vy,vz,omur,can}

  function parcacikBaslat(sahne) {
    if (pMesh) { sahne.add(pMesh); return; }
    var geo = new T.BufferGeometry();
    pPos = new Float32Array(pMax * 3);
    pRenk = new Float32Array(pMax * 3);
    for (var i = 0; i < pMax; i++) { pPos[i * 3 + 1] = -9999; }
    geo.setAttribute('position', new T.BufferAttribute(pPos, 3));
    geo.setAttribute('color', new T.BufferAttribute(pRenk, 3));
    var mat = new T.PointsMaterial({
      size: 0.36, map: DY.yuvarlakDokusu(), vertexColors: true, transparent: true,
      opacity: 0.95, depthWrite: false, sizeAttenuation: true
    });
    pMesh = new T.Points(geo, mat);
    pMesh.frustumCulled = false;
    pMesh.userData.paylas = true;
    pVeri = { vx: new Float32Array(pMax), vy: new Float32Array(pMax), vz: new Float32Array(pMax), omur: new Float32Array(pMax) };
    pSira = 0;
    sahne.add(pMesh);
  }
  var pSira = 0;

  function parcacikAt(x, y, z, vx, vy, vz, r, g, b, omur) {
    if (!pMesh) return;
    var i = pSira; pSira = (pSira + 1) % pMax;
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
    pRenk[i * 3] = r; pRenk[i * 3 + 1] = g; pRenk[i * 3 + 2] = b;
    pVeri.vx[i] = vx; pVeri.vy[i] = vy; pVeri.vz[i] = vz; pVeri.omur[i] = omur;
  }

  function parcacikGuncelle(dt) {
    if (!pMesh) return;
    for (var i = 0; i < pMax; i++) {
      var om = pVeri.omur[i];
      if (om <= 0) continue;
      om -= dt;
      pVeri.omur[i] = om;
      if (om <= 0) { pPos[i * 3 + 1] = -9999; continue; }
      pVeri.vy[i] -= 4.5 * dt;
      pPos[i * 3] += pVeri.vx[i] * dt;
      pPos[i * 3 + 1] += pVeri.vy[i] * dt;
      pPos[i * 3 + 2] += pVeri.vz[i] * dt;
      // sönükleş (renk kararır)
      pRenk[i * 3] *= (1 - 0.5 * dt); pRenk[i * 3 + 1] *= (1 - 0.5 * dt); pRenk[i * 3 + 2] *= (1 - 0.5 * dt);
    }
    pMesh.geometry.attributes.position.needsUpdate = true;
    pMesh.geometry.attributes.color.needsUpdate = true;
  }

  function temizle() {
    izSira = 0;
    if (izPos) { izPos.array.fill(0); izPos.needsUpdate = true; }
    if (pPos) { for (var i = 0; i < pMax; i++) pPos[i * 3 + 1] = -9999; pPos.needsUpdate = true; }
  }

  return {
    izBaslat: izBaslat, izEkle: izEkle,
    parcacikBaslat: parcacikBaslat, parcacikAt: parcacikAt, parcacikGuncelle: parcacikGuncelle,
    temizle: temizle
  };
})();
