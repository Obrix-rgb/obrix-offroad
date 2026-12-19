#!/usr/bin/env node
/* fizik.js testleri: arazi üretimi (kararlılık), sürüş, fren, geri vites, çarpışma, vinç, kapılar */
'use strict';
const fs = require('fs');
const path = require('path');

const kok = path.join(__dirname, '..');
// tarayıcı gibi ana bağlamda yükle (window yok → globalThis.FZ)
eval(fs.readFileSync(path.join(kok, 'app/assets/ui/oyun/fizik.js'), 'utf8'));
const FZ = globalThis.FZ;

let gecen = 0, kalan = 0;
function ok(ad, kosul, ek) {
  if (kosul) { gecen++; console.log('  ✓ ' + ad + (ek ? ' — ' + ek : '')); }
  else { kalan++; console.log('  ✗ ' + ad + (ek ? ' — ' + ek : '')); }
}
function yakin(a, b, tol) { return Math.abs(a - b) <= tol; }

function hashDizi(d) {
  let h = 2166136261;
  for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

function sur(a, arazi, sn, girdi, dt) {
  dt = dt || 1 / 60;
  const n = Math.round(sn / dt);
  for (let i = 0; i < n; i++) { FZ.adim(a, arazi, dt, girdi); FZ.adim(a, arazi, dt, girdi); }
}

new FZ.Arazi('kar', 99);   // JIT ısınması (ilk çağrı yavaş)
console.log('== Arazi üretimi');
for (const h of ['kar', 'camur', 'sehir']) {
  const t0 = Date.now();
  const a1 = new FZ.Arazi(h, 4242);
  const ms = Date.now() - t0;
  const a2 = new FZ.Arazi(h, 4242);
  ok(h + ' üretimi < 400 ms', ms < 400, ms + ' ms');
  ok(h + ' kararlı (aynı tohum → aynı yükseklik)', hashDizi(a1.h) === hashDizi(a2.h));
  let mn = 1e9, mx = -1e9, nan = 0;
  for (let i = 0; i < a1.h.length; i++) { const v = a1.h[i]; if (!isFinite(v)) nan++; if (v < mn) mn = v; if (v > mx) mx = v; }
  ok(h + ' yükseklik sonlu', nan === 0, 'min ' + mn.toFixed(1) + ' max ' + mx.toFixed(1));
  ok(h + ' kapı sayısı', a1.kapilar.length >= 7, a1.kapilar.length + ' kapı');
  ok(h + ' ağaç', a1.nesneler.agac.length > 100, a1.nesneler.agac.length + ' ağaç');
  const b = a1.baslangic;
  ok(h + ' başlangıç zeminde', isFinite(a1.yukseklik(b.x, b.z)));
  console.log('    başlangıç', b.x.toFixed(0), b.z.toFixed(0), 'yüzey', FZ.YUZEYLER[a1.yuzey(b.x, b.z)].ad);
}
const sehir = new FZ.Arazi('sehir', 7);
ok('şehir binası var', sehir.nesneler.bina.length > 100, sehir.nesneler.bina.length + ' bina');
ok('şehir parkı var', sehir.nesneler.park.length >= 3, sehir.nesneler.park.length + ' park');
ok('şehir başlangıcı asfalt', sehir.yuzey(sehir.baslangic.x, sehir.baslangic.z) === FZ.YUZEY.ASFALT,
  FZ.YUZEYLER[sehir.yuzey(sehir.baslangic.x, sehir.baslangic.z)].ad);
const camur = new FZ.Arazi('camur', 4242);
let suSay = 0; for (let i = 0; i < camur.yz.length; i++) if (camur.yz[i] === FZ.YUZEY.SU) suSay++;
ok('çamur haritasında bataklık var', suSay > 200, suSay + ' hücre');

console.log('== Sürüş: kar haritası');
{
  const arazi = new FZ.Arazi('kar', 4242);
  const a = FZ.aracUret(0, 0, 0);
  FZ.aracKoy(a, arazi, arazi.baslangic.x, arazi.baslangic.z, arazi.baslangic.aci);
  const y0 = a.y;
  sur(a, arazi, 1.0, { gaz: 0, fren: 0, direksiyon: 0 });
  ok('boşta zeminde duruyor', yakin(a.y, y0, 0.25) && a.hizKm < 1, 'y=' + a.y.toFixed(2) + ' hız=' + a.hizKm.toFixed(1));
  ok('tekerler zeminde', a.teker.every(t => t.temas === 1), a.teker.map(t => t.temas).join(','));
  const ileri0 = FZ.qdondur(a.q, 0, 0, 1);
  sur(a, arazi, 6.0, { gaz: 1, fren: 0, direksiyon: 0 });
  ok('6 sn tam gaz sonrası hız > 30 km/s', a.hizKm > 30, a.hizKm.toFixed(1) + ' km/s, vites ' + a.vites + ', devir ' + a.devir.toFixed(0));
  ok('NaN yok', isFinite(a.x) && isFinite(a.y) && isFinite(a.z) && isFinite(a.q[0]) && isFinite(a.vx));
  const yanSapma = (a.x - arazi.baslangic.x) * ileri0[2] - (a.z - arazi.baslangic.z) * ileri0[0];
  ok('direksiyonsuz düz gidiyor (yana sapma < 10 m)', Math.abs(yanSapma) < 10, 'yana sapma ' + yanSapma.toFixed(1) + ' m');
  const oncekiHiz = a.hizKm;
  let enDusuk = 1e9;
  for (let i = 0; i < 150; i++) { FZ.adim(a, arazi, 1 / 60, { gaz: 0, fren: 1, direksiyon: 0 }); if (a.hizKm < enDusuk) enDusuk = a.hizKm; }
  ok('2,5 sn frende durur', enDusuk < 3, oncekiHiz.toFixed(0) + ' → en düşük ' + enDusuk.toFixed(1));
  ok('fren ışığı yanıyor', a.frenIsik === 1 || a.vites === -1);
  sur(a, arazi, 1.2, { gaz: 0, fren: 1, direksiyon: 0 });
  ok('dururken frene basınca geri vites', a.vites === -1, 'vites ' + a.vites);
  sur(a, arazi, 3.0, { gaz: 0, fren: 1, direksiyon: 0 });
  ok('geri gidiyor', a.hizIleri < -1.5, 'ileri hız ' + a.hizIleri.toFixed(2));
  sur(a, arazi, 0.5, { gaz: 1, fren: 0, direksiyon: 0 });
  ok('gaza basınca ileri vitese döner', a.vites > 0, 'vites ' + a.vites);
}

console.log('== Direksiyon ve devrilme');
{
  const arazi = new FZ.Arazi('sehir', 7);
  const a = FZ.aracUret(0, 0, 0);
  FZ.aracKoy(a, arazi, arazi.baslangic.x, arazi.baslangic.z, arazi.baslangic.aci);
  sur(a, arazi, 2.0, { gaz: 1, fren: 0, direksiyon: 0 });
  const xOnce = a.x;
  sur(a, arazi, 2.0, { gaz: 1, fren: 0, direksiyon: 1 });
  ok('sağa dönüyor', Math.abs(a.x - xOnce) > 4, 'x kayması ' + (a.x - xOnce).toFixed(1));
  ok('devrilmedi', a.devrildi === 0, 'up ' + FZ.qdondur(a.q, 0, 1, 0)[1].toFixed(2));
  sur(a, arazi, 1.5, { gaz: 1, fren: 0, direksiyon: -1, elFreni: 1 });
  ok('el freniyle kayma', a.kayma > 0.05, 'kayma ' + a.kayma.toFixed(2));
}

console.log('== Çarpışma');
{
  const arazi = new FZ.Arazi('sehir', 7);
  const b = arazi.nesneler.bina[0];
  const a = FZ.aracUret(0, 0, 0);
  FZ.aracKoy(a, arazi, b.x, b.z - b.hz - 14, 0);
  let carp = 0;
  for (let i = 0; i < 360; i++) {
    FZ.adim(a, arazi, 1 / 60, { gaz: 1, fren: 0, direksiyon: 0 });
    if (a.carpma > carp) carp = a.carpma;
  }
  ok('binaya çarptı', carp > 1, 'çarpma ' + carp.toFixed(1) + ' m/s');
  ok('bina içine girmedi', a.z < b.z - b.hz + 2.0, 'z ' + a.z.toFixed(1) + ' bina ön yüz ' + (b.z - b.hz).toFixed(1));
}

console.log('== Vinç');
{
  const arazi = new FZ.Arazi('kar', 4242);
  const agac = arazi.nesneler.agac.find(t => Math.abs(t.x) < 300 && Math.abs(t.z) < 300);
  const a = FZ.aracUret(0, 0, 0);
  FZ.aracKoy(a, arazi, agac.x, agac.z - 18, 0);
  sur(a, arazi, 0.5, { gaz: 0, fren: 0, direksiyon: 0, vinc: 1 });
  ok('vinç bağlandı', a.vinc.aktif === 1, 'çapa ' + a.vinc.ax.toFixed(0) + ',' + a.vinc.az.toFixed(0));
  const d0 = Math.hypot(a.x - agac.x, a.z - agac.z);
  sur(a, arazi, 3.0, { gaz: 0, fren: 0, direksiyon: 0, vinc: 1 });
  const d1 = Math.hypot(a.x - agac.x, a.z - agac.z);
  ok('ağaca doğru çekti', d1 < d0 - 4, d0.toFixed(1) + ' → ' + d1.toFixed(1));
  ok('yaklaşınca halat bırakır', a.vinc.aktif === 0 || d1 < 7, 'aktif ' + a.vinc.aktif + ' d ' + d1.toFixed(1));
}

console.log('== Kapılar');
{
  const arazi = new FZ.Arazi('sehir', 7);
  const k = arazi.kapilar[0];
  ok('kapı koordinatları sonlu', isFinite(k.x) && isFinite(k.z) && isFinite(k.aci));
  const arazi2 = new FZ.Arazi('sehir', 8);
  ok('farklı tohum → şehir yine geçerli', arazi2.kapilar.length === arazi.kapilar.length);
}

console.log('== Hız: asfalt vs kar');
{
  const seh = new FZ.Arazi('sehir', 7);
  const a1 = FZ.aracUret(0, 0, 0);
  FZ.aracKoy(a1, seh, sehir.baslangic.x, sehir.baslangic.z, sehir.baslangic.aci);
  sur(a1, seh, 5.0, { gaz: 1, fren: 0, direksiyon: 0 });
  const kar2 = new FZ.Arazi('kar', 4242);
  const a2 = FZ.aracUret(0, 0, 0);
  FZ.aracKoy(a2, kar2, kar2.baslangic.x, kar2.baslangic.z, kar2.baslangic.aci);
  sur(a2, kar2, 5.0, { gaz: 1, fren: 0, direksiyon: 0 });
  console.log('    asfalt ' + a1.hizKm.toFixed(0) + ' km/s · kar yolu ' + a2.hizKm.toFixed(0) + ' km/s');
  ok('asfalt en az kardan hızlı', a1.hizKm > a2.hizKm - 5, a1.hizKm.toFixed(0) + ' vs ' + a2.hizKm.toFixed(0));
}

console.log('== Lastikler');
{
  const kar2 = new FZ.Arazi('kar', 4242);
  function dene(lastik) {
    const a = FZ.aracUret(0, 0, 0, lastik);
    FZ.aracKoy(a, kar2, kar2.baslangic.x, kar2.baslangic.z, kar2.baslangic.aci);
    sur(a, kar2, 5.0, { gaz: 1, fren: 0, direksiyon: 0 });
    return a.hizKm;
  }
  const karma = dene('karma'), karL = dene('kar'), asfaltL = dene('asfalt');
  console.log('    kar yolunda: karma ' + karma.toFixed(1) + ' · kar lastiği ' + karL.toFixed(1) + ' · asfalt lastiği ' + asfaltL.toFixed(1));
  ok('kar lastiği karda karmadan hızlı', karL > karma, karL.toFixed(1) + ' vs ' + karma.toFixed(1));
  ok('asfalt lastiği karda karmadan yavaş', asfaltL < karma, asfaltL.toFixed(1) + ' vs ' + karma.toFixed(1));
  ok('bilinmeyen lastik → karma', FZ.aracUret(0, 0, 0, 'yok').lastik === 'karma');
  const a1 = FZ.aracUret(0, 0, 0, 'asfalt'), a2 = FZ.aracUret(0, 0, 0, 'kar');
  ok('lastik katsayıları tanımlı', a1.lastikKat.length === FZ.YUZEYLER.length && a2.lastikKat[FZ.YUZEY.KAR] > 1);
}

console.log('\n' + gecen + ' geçti, ' + kalan + ' kaldı');
process.exit(kalan ? 1 : 0);
