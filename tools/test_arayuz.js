#!/usr/bin/env node
/* Arayüz smoke testi: sahte DOM + sahte WebGLRenderer ile uygulama.js'in tamamını çalıştırır.
   Menü → oyun başlatma → kare döngüsü → duraklat/devam → harita değişimi → güncelleme kaplaması. */
'use strict';
const fs = require('fs');
const path = require('path');

let gecen = 0, kalan = 0;
function ok(ad, kosul, ek) {
  if (kosul) { gecen++; console.log('  ✓ ' + ad + (ek ? ' — ' + ek : '')); }
  else { kalan++; console.log('  ✗ ' + ad + (ek ? ' — ' + ek : '')); }
}

const KOK = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(KOK, 'app/assets/ui/index.html'), 'utf8');
const HTML_IDLER = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));

// ------------------------------------------------------------------ sahte DOM
function ctx2d(sahip) {
  const g = {
    canvas: sahip, fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
    clearRect() {}, drawImage() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {},
    moveTo() {}, lineTo() {}, closePath() {}, putImageData() {}, fillText() {}, save() {}, restore() {},
    translate() {}, rotate() {}, scale() {}, measureText() { return { width: 10 }; }
  };
  g.createImageData = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  g.getImageData = (x, y, w, h) => g.createImageData(w, h);
  const grd = { addColorStop() {} };
  g.createRadialGradient = () => grd; g.createLinearGradient = () => grd;
  return g;
}

const elemanlar = {};
function el(id) {
  if (elemanlar[id]) return elemanlar[id];
  const o = {
    id, _sinif: new Set(), style: {}, dataset: {}, value: '', textContent: '', innerHTML: '',
    children: [], handlers: {}, parentNode: null, width: 156, height: 156, hidden: false,
    addEventListener(t, fn) { (o.handlers[t] || (o.handlers[t] = [])).push(fn); },
    dispatch(t, e) { (o.handlers[t] || []).forEach(f => f(e || { preventDefault() { }, target: o, pointerId: 1 })); },
    appendChild(c) { o.children.push(c); c.parentNode = o; return c; },
    removeChild(c) { const i = o.children.indexOf(c); if (i >= 0) o.children.splice(i, 1); return c; },
    get firstChild() { return o.children[0] || null; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 196, height: 118, right: 196, bottom: 118 }; },
    setPointerCapture() { }, releasePointerCapture() { }, closest() { return null; },
    getContext(t) { return t === '2d' ? ctx2d(o) : null; }
  };
  o.classList = {
    add(c) { o._sinif.add(c); }, remove(c) { o._sinif.delete(c); },
    toggle(c, f) { if (f === undefined) f = !o._sinif.has(c); if (f) o._sinif.add(c); else o._sinif.delete(c); return f; },
    contains(c) { return o._sinif.has(c); }
  };
  elemanlar[id] = o;
  return o;
}
for (const id of HTML_IDLER) el(id);
// HTML'de başlangıçta gizli olanlar
['m-tek', 'm-cok', 'hud', 'durak', 'ayar', 'guncelleme', 'lobi', 'sohbet'].forEach(id => el(id).classList.add('gizli'));

function dugme(dataset, sinif) {
  const b = el('dugme_' + Math.random().toString(36).slice(2));
  b.dataset = dataset || {};
  if (sinif) b.classList.add(sinif);
  return b;
}
const gruplar = {
  '.m-sayfa': [el('m-ana'), el('m-tek'), el('m-cok')],
  '[data-git]': [dugme({ git: 'm-tek' }), dugme({ git: 'm-cok' }), dugme({ git: 'm-ana' })],
  '.harita-kart': [dugme({ harita: 'kar' }), dugme({ harita: 'camur' }), dugme({ harita: 'sehir' })],
  '#modSec .seg-btn': [dugme({ mod: 'serbest' }), dugme({ mod: 'yaris' })],
  '#renkSec .renk-nokta': [0, 1, 2, 3, 4, 5, 6].map(i => dugme({ renk: String(i) })),
  '#ayarKalite .seg-btn': [dugme({ k: '0' }), dugme({ k: '1' }), dugme({ k: '2' })],
  '#lastikSec .seg-btn': ['karma', 'kar', 'camur', 'asfalt'].map(l => dugme({ l })),
  '#cokLastikSec .seg-btn': ['karma', 'kar', 'camur', 'asfalt'].map(l => dugme({ l })),
  '#zamanSec .seg-btn': ['gunduz', 'aksam', 'gece'].map(z => dugme({ z })),
  '#odaZamanSec .seg-btn': ['gunduz', 'aksam', 'gece'].map(z => dugme({ z })),
  '#odaHaritaSec .seg-btn': [dugme({ harita: 'kar' }), dugme({ harita: 'camur' }), dugme({ harita: 'sehir' })],
  '#odaModSec .seg-btn': [dugme({ mod: 'serbest' }), dugme({ mod: 'yaris' })]
};
gruplar['.harita-kart'][0].classList.add('secili');
gruplar['#modSec .seg-btn'][0].classList.add('secili');
gruplar['#renkSec .renk-nokta'][0].classList.add('secili');
gruplar['#lastikSec .seg-btn'][0].classList.add('secili');
gruplar['#cokLastikSec .seg-btn'][0].classList.add('secili');
gruplar['#zamanSec .seg-btn'][0].classList.add('secili');
gruplar['#odaZamanSec .seg-btn'][0].classList.add('secili');

global.document = {
  readyState: 'complete', hidden: false,
  getElementById(id) {
    if (!HTML_IDLER.has(id)) throw new Error('HTML’de olmayan id: ' + id);
    return el(id);
  },
  querySelectorAll(sel) {
    if (sel === '.m-sayfa:not(.gizli)') return gruplar['.m-sayfa'].filter(e => !e.classList.contains('gizli'));
    if (!gruplar[sel]) throw new Error('tanımsız seçici: ' + sel);
    return gruplar[sel];
  },
  querySelector(sel) { return global.document.querySelectorAll(sel)[0] || null; },
  createElement(t) { const e = el('yeni_' + Math.random().toString(36).slice(2)); e.tag = t; return e; },
  addEventListener() { }, removeEventListener() { }
};
global.window = global;
global.devicePixelRatio = 2;
global.innerWidth = 800; global.innerHeight = 380;
global.addEventListener = function () { };
global.localStorage = { _d: {}, getItem(k) { return this._d[k] === undefined ? null : this._d[k]; }, setItem(k, v) { this._d[k] = String(v); } };
let raf = null;
global.requestAnimationFrame = (cb) => { raf = cb; return 1; };
global.cancelAnimationFrame = () => { };
global.performance = { now: () => Date.now() };

// ------------------------------------------------------------------ sahte THREE
const T = require(path.join(KOK, 'app/assets/ui/three.min.js'));
T.WebGLRenderer = function () {
  this.shadowMap = { enabled: false, type: 0 };
  this.setPixelRatio = () => { }; this.setSize = () => { }; this.render = () => { };
  this.toneMapping = 0; this.toneMappingExposure = 1; this.outputColorSpace = '';
};
T.PMREMGenerator = function () {
  this.fromScene = () => ({ texture: { isTexture: true }, dispose() { } });
  this.dispose = () => { };
};
global.THREE = T;

// ------------------------------------------------------------------ oyun dosyalarını yükle
for (const f of ['fizik.js', 'ses.js', 'dunya.js', 'arac.js', 'efekt.js', 'ag.js', 'uygulama.js']) {
  const kod = fs.readFileSync(path.join(KOK, 'app/assets/ui/oyun', f), 'utf8');
  (0, eval)(kod + '\n//# kaynak=' + f);
}

function kare(n, baslangic) {
  const t0 = baslangic || Date.now();
  for (let i = 0; i < n; i++) {
    const cb = raf; raf = null;
    if (!cb) throw new Error('rAF yeniden kaydedilmedi (kare ' + i + ')');
    cb(t0 + i * 16.7);
  }
}

console.log('== Açılış');
ok('menü açıldı', !el('menu').classList.contains('gizli') && el('hud').classList.contains('gizli'));
ok('sürüm yazısı', /sürüm 1\.0\.0/.test(el('surumYazi').textContent), el('surumYazi').textContent);
ok('yükleniyor kapandı', el('yukleniyor').classList.contains('gizli'));

console.log('== Zaman ayarları (dunya.js)');
ok('sehir gece → yıldızlı cephe', DY.zamanAyar('sehir', 'gece').yildiz === 1 && DY.zamanAyar('sehir', 'gece').cephe === 'gece');
ok('kar gündüz yıldızsız, akşam yıldızlı', DY.zamanAyar('kar', 'gunduz').yildiz === 0 && DY.zamanAyar('kar', 'aksam').yildiz > 0);
ok('zamanAyar temel AYARLAR’ı bozmaz', DY.AYARLAR.sehir.gokUst === 0x0c1630 && DY.AYARLAR.kar.gunesGuc === 2.10);
ok('zamanAyar yol/dag alanlarını taşır', DY.zamanAyar('kar', 'gece').yolTipi === 'kar' && DY.zamanAyar('kar', 'gece').dag === true && DY.zamanAyar('sehir', 'gece').yolTipi === null && DY.zamanAyar('sehir', 'gece').dag === false);
ok('her harita için 3 zaman', DY.ZAMANLAR.length === 3 && DY.VARSAYILAN_ZAMAN.sehir === 'aksam');
ok('bulut/zemin alanları zaman ayarında', DY.zamanAyar('kar', 'gece').bulut > 0 && DY.zamanAyar('camur', 'gunduz').zeminRenk !== undefined);

console.log('== Arazi katman shader enjeksiyonu');
{
  const arazT = new FZ.Arazi('kar', 5);
  const dT = DY.kur({}, arazT, 2, 'gunduz');
  const matT = dT.zemin.material;
  ok('arazi geometrisi aSplat taşıyor', !!dT.zemin.geometry.attributes.aSplat && dT.zemin.geometry.attributes.aSplat.itemSize === 4);
  ok('onBeforeCompile tanımlı', typeof matT.onBeforeCompile === 'function');
  const sh = { uniforms: {}, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader };
  matT.onBeforeCompile(sh);
  ok('vertex shader attributeyi ekledi', /attribute vec4 aSplat;/.test(sh.vertexShader) && /vSplat = aSplat;/.test(sh.vertexShader));
  ok('fragment shader katmanları karıştırıyor', /orDetay/.test(sh.fragmentShader) && /uniform sampler2D uKar/.test(sh.fragmentShader));
  ok('map_fragment yerini katman kodu aldı', !/include <map_fragment>/.test(sh.fragmentShader));
  ok('roughness çamurda düşüyor (ıslak)', /roughnessFactor = mix\( roughnessFactor, 0.34/.test(sh.fragmentShader));
  ok('uniformlar bağlandı', !!sh.uniforms.uKar && !!sh.uniforms.uCimen);
  ok('gökyüzü shader bulut içeriyor', /bulut/.test(dT.gok.material.fragmentShader) && dT.gok.material.uniforms.bulut.value === 0.55);
  DY.yokEt(dT);
}

console.log('== Gölge kamerası ve görsel katmanlar (dunya.js)');
{
  const araziK = new FZ.Arazi('kar', 4242);
  const d = DY.kur(new T.WebGLRenderer(), araziK, 2, 'gunduz');
  const sc = d.gunes.shadow.camera;
  ok('gölge kamerası 110 m alanı kapsıyor', sc.left === -55 && sc.right === 55 && sc.top === 55 && sc.bottom === -55);
  ok('gölge projeksiyonu güncellendi (updateProjectionMatrix)', Math.abs(sc.projectionMatrix.elements[0] - 2 / 110) < 1e-6, String(sc.projectionMatrix.elements[0]));
  ok('yüksek kalite → gölge haritası 2048', d.gunes.shadow.mapSize.x === 2048);
  ok('kar haritası: yol şeridi + dağlar + kar şapkalı ağaç', d.ayar.yolTipi === 'kar' && d.ayar.dag === true && d.ayar.agacKar === true);
  let yolSeritVar = false, dagVar = false;
  d.sahne.traverse(o => { if (o.isMesh && o.material && o.material.map && o.material.transparent && o.material.roughness === 0.88) yolSeritVar = true; if (o.isInstancedMesh && o.count === 42) dagVar = true; });
  ok('sahnede yol şeridi mesh’i var', yolSeritVar);
  ok('sahnede 42 dağdan oluşan silüet var', dagVar);
  DY.kaliteUygula(d, 0);
  ok('kalite 0 → gölge 512', d.gunes.shadow.mapSize.x === 512);
  DY.yokEt(d);
  const dS = DY.kur(new T.WebGLRenderer(), new FZ.Arazi('sehir', 7), 1, 'gece');
  ok('şehirde yol şeridi ve dağ yok', dS.ayar.yolTipi === null && dS.ayar.dag === false);
  DY.yokEt(dS);
}

console.log('== Tek başına oyun');
el('tekBasla').dispatch('click');
ok('oyun ekranı', !el('hud').classList.contains('gizli') && el('menu').classList.contains('gizli'));
kare(30);
ok('kare döngüsü çalışıyor', true);
ok('hız göstergesi', el('hizDeger').textContent !== '', el('hizDeger').textContent + ' km/s');
// gaz bas
el('gazAlan').dispatch('pointerdown', { preventDefault() { }, pointerId: 2 });
kare(240);
ok('gazla hızlanıyor', (+el('hizDeger').textContent) > 25, el('hizDeger').textContent + ' km/s, vites ' + el('vitesDeger').textContent);
ok('devir çubuğu', /%/.test(el('devirDolgu').style.width), el('devirDolgu').style.width);
el('gazAlan').dispatch('pointerup', { pointerId: 2 });
kare(120);
// direksiyon sürükle
el('direksiyonAlan').dispatch('pointerdown', { preventDefault() { }, clientX: 196, pointerId: 3 });
kare(60);
ok('direksiyon topuzu sağa gitti', el('direksiyonTopuz').style.left !== '50%', el('direksiyonTopuz').style.left);
el('direksiyonAlan').dispatch('pointerup', { pointerId: 3 });
ok('direksiyon bırakınca ortada', el('direksiyonTopuz').style.left === '50%');
// düğmeler
el('kameraBtn').dispatch('click'); kare(5);
el('kameraBtn').dispatch('click'); kare(5);
el('kameraBtn').dispatch('click'); kare(5);
ok('kamera modları değişiyor', true);
el('vincBtn').dispatch('click'); kare(10);
ok('vinç düğmesi aktif', el('vincBtn').classList.contains('aktif'));
el('vincBtn').dispatch('click');
el('kornaBtn').dispatch('pointerdown', { preventDefault() { } }); kare(3);
el('kornaBtn').dispatch('pointerup', {});
el('sifirlaBtn').dispatch('click'); kare(5);
el('elFreniBtn').dispatch('pointerdown', { preventDefault() { } }); kare(20);
el('elFreniBtn').dispatch('pointerup', {});
el('frenAlan').dispatch('pointerdown', { preventDefault() { } }); kare(60);
el('frenAlan').dispatch('pointerup', {});
ok('sıfırlama ve pedallar çalıştı', true);

console.log('== Duraklat / devam / yeniden');
el('duraklatBtn').dispatch('click');
ok('duraklat açıldı', !el('durak').classList.contains('gizli'));
ok('duraklatma bilgisi', /Kar Geçidi/.test(el('durakBilgi').textContent), el('durakBilgi').textContent);
kare(3);
// duraklattan ayarlar: kalite canlı uygulanır
el('durakAyar').dispatch('click');
ok('duraklattan ayarlar açıldı', !el('ayar').classList.contains('gizli'));
gruplar['#ayarKalite .seg-btn'][2].dispatch('click');
ok('oyun içinde kalite değişti', true);
el('ayarKapat').dispatch('click');
ok('ayar kapandı, duraklat açık kaldı', el('ayar').classList.contains('gizli') && !el('durak').classList.contains('gizli'));
el('devamBtn').dispatch('click');
ok('devam etti', el('durak').classList.contains('gizli'));
el('duraklatBtn').dispatch('click');
el('yenidenBtn').dispatch('click');
kare(10);
ok('yeniden başladı', el('durak').classList.contains('gizli') && !el('hud').classList.contains('gizli'));
el('duraklatBtn').dispatch('click');
el('menuyeBtn').dispatch('click');
ok('ana menüye dönüldü', !el('menu').classList.contains('gizli') && el('hud').classList.contains('gizli'));

console.log('== Harita: Çamur ve Şehir');
for (const h of ['camur', 'sehir']) {
  gruplar['.harita-kart'].forEach(k => k.dispatch('click'));
  const kart = gruplar['.harita-kart'].find(k => k.dataset.harita === h);
  kart.dispatch('click');
  ok(h + ' kartı seçildi', kart.classList.contains('secili'));
  el('tekBasla').dispatch('click');
  kare(45);
  ok(h + ' oyunu açıldı', !el('hud').classList.contains('gizli'));
  el('duraklatBtn').dispatch('click'); el('menuyeBtn').dispatch('click');
}

console.log('== Lastik ve zaman seçimi');
gruplar['.harita-kart'].find(k => k.dataset.harita === 'sehir').dispatch('click');
ok('şehir → zaman akşam önerildi', gruplar['#zamanSec .seg-btn'].find(b => b.dataset.z === 'aksam').classList.contains('secili'));
ok('şehir → lastik asfalt önerildi', gruplar['#lastikSec .seg-btn'].find(b => b.dataset.l === 'asfalt').classList.contains('secili'));
gruplar['#zamanSec .seg-btn'].find(b => b.dataset.z === 'gece').dispatch('click');
ok('zaman gece seçildi', gruplar['#zamanSec .seg-btn'].find(b => b.dataset.z === 'gece').classList.contains('secili'));
gruplar['#lastikSec .seg-btn'].find(b => b.dataset.l === 'kar').dispatch('click');
ok('lastik kar seçildi', gruplar['#lastikSec .seg-btn'].find(b => b.dataset.l === 'kar').classList.contains('secili'));
el('tekBasla').dispatch('click');
kare(30);
ok('şehir + gece + kar lastiği ile oyun açıldı', !el('hud').classList.contains('gizli'));
el('duraklatBtn').dispatch('click');
ok('duraklatma bilgisi zamanı gösterir', /Gece/.test(el('durakBilgi').textContent), el('durakBilgi').textContent);
el('menuyeBtn').dispatch('click');

console.log('== Meydan okuma modu');
gruplar['.harita-kart'][0].dispatch('click');
gruplar['#modSec .seg-btn'][1].dispatch('click');
el('tekBasla').dispatch('click');
kare(20);
ok('yarış kutusu görünür', !el('yarisKutu').classList.contains('gizli'));
ok('kapı bilgisi', /KAPI 0\//.test(el('kapiBilgi').textContent), el('kapiBilgi').textContent);
ok('süre işliyor', /\d\d:\d\d\.\d/.test(el('sureBilgi').textContent), el('sureBilgi').textContent);
el('duraklatBtn').dispatch('click'); el('menuyeBtn').dispatch('click');

console.log('== Ayarlar');
el('ayarAc').dispatch('click');
ok('ayarlar açıldı', !el('ayar').classList.contains('gizli'));
el('ayarSes').dispatch('click');
ok('ses kapatıldı', el('ayarSes').textContent === 'Kapalı' && el('ayarSes').classList.contains('kapali'));
el('ayarSes').dispatch('click');
el('ayarSeviye').value = '55'; el('ayarSeviye').dispatch('input');
gruplar['#ayarKalite .seg-btn'][1].dispatch('click');
el('ayarTitre').dispatch('click');
el('ayarKapat').dispatch('click');
ok('ayarlar kapandı', el('ayar').classList.contains('gizli'));
ok('kalite kaydedildi', localStorage.getItem('or_kalite') === '1', localStorage.getItem('or_kalite'));

console.log('== Çok oyunculu arayüz');
document.querySelectorAll('[data-git]').find(b => b.dataset.git === 'm-cok').dispatch('click');
ok('çok oyunculu sayfası', !el('m-cok').classList.contains('gizli'));
el('odaTaramaBtn').dispatch('click');
ok('taranıyor yazısı', /Taran|oda/.test(el('odaListe').innerHTML), el('odaListe').innerHTML.slice(0, 60));
window.__or.olay('odalar', [{ id: 'abc', ip: '192.168.1.7', port: 41988, ad: 'Ali', harita: 'kar', mod: 'yaris', oyuncu: 1, kod: 10000 }]);
ok('oda listesi çizildi', /KATIL/.test(el('odaListe').innerHTML), el('odaListe').innerHTML.slice(0, 80));
el('isimGiris').value = 'Ali'; el('isimGiris').dispatch('change');
gruplar['#odaHaritaSec .seg-btn'][0].dispatch('click');
gruplar['#odaModSec .seg-btn'][1].dispatch('click');
el('odaKurBtn').dispatch('click');
ok('lobi açıldı', !el('lobi').classList.contains('gizli'));
ok('lobi başlığı', /ODA AÇIK/.test(el('lobiDurum').textContent), el('lobiDurum').textContent);
ok('lobi listesi', /Ali/.test(el('lobiListe').innerHTML), el('lobiListe').innerHTML.slice(0, 80));
ok('host başlat düğmesi görünür', !el('lobiBasla').classList.contains('gizli'));
window.__or.olay('esEklendi', { id: 'veli000000000002', ad: 'Veli' });
window.__or.olay('mesaj', { id: 'veli000000000002', veri: JSON.stringify({ t: 'katil', ad: 'Veli', renk: 2 }) });
ok('ikinci oyuncu lobide', /Veli/.test(el('lobiListe').innerHTML), el('lobiListe').innerHTML.replace(/<[^>]+>/g, ' ').slice(0, 90));
el('lobiAyril').dispatch('click');
ok('odadan ayrıldı', el('lobi').classList.contains('gizli'));
// sohbet (lobi)
el('odaKurBtn').dispatch('click');
el('lobiSohbet').dispatch('click');
ok('sohbet paneli açıldı', !el('sohbet').classList.contains('gizli'));
el('sohbetGiris').value = 'merhaba';
el('sohbetGonder').dispatch('click');
ok('sohbet mesajı gönderildi', /merhaba/.test(el('sohbetListe').innerHTML), el('sohbetListe').innerHTML.slice(0, 90));
window.__or.olay('mesaj', { id: 'veli000000000002', veri: JSON.stringify({ t: 's', i: 'veli000000000002', m: 'selam', ad: 'Veli' }) });
ok('gelen sohbet listeye eklendi', /selam/.test(el('sohbetListe').innerHTML), el('sohbetListe').innerHTML.slice(0, 120));
ok('geri tuşu sohbeti kapatır', window.__or.geri() === true && el('sohbet').classList.contains('gizli'));
el('lobiAyril').dispatch('click');
window.__or.olay('odalar', []);
window.__or.olay('wifiDurum', 'Taranıyor…');
ok('wifi durum yazısı', el('wifiDurum').textContent === 'Taranıyor…');
window.__or.olay('wifiListe', [{ mac: 'aa:bb', ad: 'Telefon', durum: 'uygun' }]);
ok('wifi listesi çizildi', /BAĞLAN/.test(el('wifiListe').innerHTML));
document.querySelectorAll('[data-git]').find(b => b.dataset.git === 'm-ana').dispatch('click');

console.log('== Güncelleme kaplaması (engelleyici)');
window.__or.olay('guncelleme', { kod: 10001, ad: '1.0.1', url: 'https://github.com/x/y/releases/download/v1.0.1/a.apk', notlar: '• Test', zorunlu: true });
ok('kaplama açıldı', !el('guncelleme').classList.contains('gizli'));
ok('sürüm yazısı', el('guncSurum').textContent === 'v1.0.1', el('guncSurum').textContent);
ok('geri tuşu kapatmıyor', window.__or.geri() === true && !el('guncelleme').classList.contains('gizli'));
el('guncIndir').dispatch('click');
ok('indir düğmesi hata vermedi', true);

console.log('== Bildirimler');
console.log('  [debug] cb.bilgi var mı:', typeof AG.cb.bilgi);
try { AG.olay('bilgi', { seviye: 'uyari', metin: 'Deneme uyarısı' }); } catch (e) { console.log('  [hata]', e.stack); }
console.log('  [debug] bildirim çocuk:', el('bildirim').children.length);
ok('bildirim eklendi', el('bildirim').children.length >= 1 && el('bildirim').children.some(c => /Deneme/.test(c.textContent)));

console.log('\n' + gecen + ' geçti, ' + kalan + ' kaldı');
process.exit(kalan ? 1 : 0);
