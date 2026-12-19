/* uygulama.js — menü, oturum, oyun döngüsü, HUD, dokunmatik giriş, kamera,
   çok oyunculu arayüz ve güncelleme kaplaması. */
(function () {
  'use strict';
  var T = window.THREE;
  function $(id) { return document.getElementById(id); }

  var RENK_HEX = ['#e05252', '#ff8a2a', '#4f8fe0', '#46a35b', '#e8eef7', '#8b93a0', '#e2c044'];
  var HARITA_AD = { kar: 'Kar Geçidi', camur: 'Çamur Ormanı', sehir: 'Şehir' };
  var ZAMAN_AD = { gunduz: 'Gündüz', aksam: 'Akşam', gece: 'Gece' };
  var LASTIK_AD = { karma: 'Karma', kar: 'Kar', camur: 'Çamur', asfalt: 'Asfalt' };
  // Harita seçilince önerilen zaman + lastik
  var HARITA_ONERI = {
    kar: { zaman: 'gunduz', lastik: 'kar' },
    camur: { zaman: 'gunduz', lastik: 'camur' },
    sehir: { zaman: 'aksam', lastik: 'asfalt' }
  };

  // ------------------------------------------------------------ durum
  var AYAR = { ses: 1, seviye: 0.8, kalite: 2, titre: 1 };
  var bilgi = { surum: '1.0.0', kod: 1, oyuncuAdi: 'Sürücü', oyunId: 'yerel' };
  var ekran = 'yukleniyor';
  var ayarAcik = false;
  var engelAcik = false;
  var secili = { harita: 'kar', mod: 'serbest', renk: 0, lastik: 'karma', zaman: 'gunduz' };
  var odaSec = { harita: 'kar', mod: 'serbest', zaman: 'gunduz' };
  var sohbetAcik = false, sohbetKayit = [];

  var renderer = null, kamera = null;
  var dunya = null, arazi = null, oturum = null, benimOyuncu = null;
  var miniZemin = null, miniCtx = null;
  var kameraMod = 0;
  var kam = { x: 0, y: 0, z: 0, sars: 0, kurulu: false };
  var giris = { gaz: 0, fren: 0, direksiyon: 0, elFreni: false, vinc: false, korna: false };
  var klavye = { gaz: 0, fren: 0, sol: 0, sag: 0, elFreni: false, korna: false };
  var dAktifId = null;
  var sonKare = 0, zaman = 0, akkum = 0;
  var hudSon = { hiz: -1, vites: '', zaman: 0, liste: 0, mini: 0 };
  var mesajSayac = 0;
  var rekorKey = null;
  var kornaSayac = 0;
  var vincUyari = 0;

  // ------------------------------------------------------------ ayar saklama
  function ayarOku(k, v) {
    try { if (window.OR) return OR.ayarOku(k, v); } catch (e) { }
    try { var x = localStorage.getItem('or_' + k); return x === null ? v : x; } catch (e) { }
    return v;
  }
  function ayarYaz(k, v) {
    try { if (window.OR) { OR.ayarYaz(k, v); return; } } catch (e) { }
    try { localStorage.setItem('or_' + k, v); } catch (e) { }
  }
  function kacis(s) {
    return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function sureMetin(ms) {
    if (!ms || ms < 0) ms = 0;
    var t = ms / 1000;
    var dk = Math.floor(t / 60), sn = t - dk * 60;
    var snStr = sn < 10 ? '0' + sn.toFixed(1) : sn.toFixed(1);
    return (dk < 10 ? '0' + dk : dk) + ':' + snStr;
  }

  // ------------------------------------------------------------ bildirim
  function bildirim(metin, tur) {
    var kok = $('bildirim');
    if (!kok) return;
    var d = document.createElement('div');
    d.className = 'bildirim-kutu' + (tur ? ' ' + tur : '');
    d.textContent = metin;
    kok.appendChild(d);
    while (kok.children.length > 3) kok.removeChild(kok.firstChild);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3200);
  }

  function mesajGoster(metin, sn) {
    var el = $('hudMesaj');
    el.textContent = metin;
    el.classList.add('gorunur');
    mesajSayac = sn || 1.6;
  }

  function titret() { try { if (window.OR && AYAR.titre) OR.titret(); } catch (e) { } }

  // ------------------------------------------------------------ sohbet (çok oyunculu)
  function sohbetCiz() {
    var el = $('sohbetListe');
    if (!el) return;
    if (!sohbetKayit.length) { el.innerHTML = '<div class="sohbet-bos">Henüz mesaj yok.</div>'; return; }
    var h = '';
    for (var i = 0; i < sohbetKayit.length; i++) {
      var s = sohbetKayit[i];
      h += '<div class="sohbet-satir"><span class="sohbet-kim' + (s.benim ? ' benim' : '') + '">' + kacis(s.ad) + '</span>'
        + '<span class="sohbet-zaman">' + s.saat + '</span><div>' + kacis(s.metin) + '</div></div>';
    }
    el.innerHTML = h;
  }

  function sohbetEkle(ad, metin, benim) {
    var d = new Date();
    var saat = (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
    sohbetKayit.push({ ad: ad, metin: String(metin || '').slice(0, 80), benim: !!benim, saat: saat });
    if (sohbetKayit.length > 40) sohbetKayit.shift();
    if (sohbetAcik) sohbetCiz();
  }

  function sohbetAc() {
    if (AG.durum().rol === 'yok') { bildirim('Sohbet için bir odaya katıl', 'uyari'); return; }
    sohbetAcik = true;
    $('sohbet').classList.remove('gizli');
    sohbetCiz();
    try { $('sohbetGiris').focus(); } catch (e) { }
  }

  function sohbetKapatPanel() {
    sohbetAcik = false;
    $('sohbet').classList.add('gizli');
  }

  function sohbetGonder() {
    var g = $('sohbetGiris');
    var metin = String(g.value || '').trim();
    if (!metin) return;
    if (AG.durum().rol === 'yok') { bildirim('Sohbet için bir odaya katıl', 'uyari'); return; }
    AG.sohbet(metin);
    sohbetEkle(AG.isim() + ' (sen)', metin, true);
    g.value = '';
    SES.tik();
  }

  function segSync() {
    var ls = document.querySelectorAll('#lastikSec .seg-btn');
    for (var i = 0; i < ls.length; i++) ls[i].classList.toggle('secili', ls[i].dataset.l === secili.lastik);
    var cs = document.querySelectorAll('#cokLastikSec .seg-btn');
    for (var j = 0; j < cs.length; j++) cs[j].classList.toggle('secili', cs[j].dataset.l === secili.lastik);
    var zs = document.querySelectorAll('#zamanSec .seg-btn');
    for (var k = 0; k < zs.length; k++) zs[k].classList.toggle('secili', zs[k].dataset.z === secili.zaman);
  }

  function odaZamanSync() {
    var zs = document.querySelectorAll('#odaZamanSec .seg-btn');
    for (var i = 0; i < zs.length; i++) zs[i].classList.toggle('secili', zs[i].dataset.z === odaSec.zaman);
  }

  /** Grafik kalitesini canlı sahneye uygula (duraklat/ayarlar sırasında da). */
  function kaliteUygula() {
    if (renderer) pencereBoyut();
    if (dunya) { try { DY.kaliteUygula(dunya, AYAR.kalite); } catch (e) { } }
    if (kamera) {
      var yeniFar = AYAR.kalite === 0 ? 800 : 1500;
      if (kamera.far !== yeniFar) { kamera.far = yeniFar; kamera.updateProjectionMatrix(); }
    }
  }

  // ------------------------------------------------------------ ekran / menü
  function menuGit(id) {
    var sayfalar = document.querySelectorAll('.m-sayfa');
    for (var i = 0; i < sayfalar.length; i++) sayfalar[i].classList.toggle('gizli', sayfalar[i].id !== id);
  }

  function menuAc() {
    ekran = 'menu';
    if (sohbetAcik) sohbetKapatPanel();
    $('hud').classList.add('gizli');
    $('durak').classList.add('gizli');
    $('menu').classList.remove('gizli');
    $('lobi').classList.add('gizli');
    menuGit('m-ana');
    try { SES.guncelle(null); SES.korna(false); SES.vinc(false); } catch (e) { }
  }

  function ayarAc() {
    ayarAcik = true;
    $('ayar').classList.remove('gizli');
    ayarYansit();
  }
  function ayarKapat() {
    ayarAcik = false;
    $('ayar').classList.add('gizli');
  }
  function ayarYansit() {
    $('ayarSes').textContent = AYAR.ses ? 'Açık' : 'Kapalı';
    $('ayarSes').classList.toggle('kapali', !AYAR.ses);
    $('ayarSeviye').value = Math.round(AYAR.seviye * 100);
    var kb = document.querySelectorAll('#ayarKalite .seg-btn');
    for (var i = 0; i < kb.length; i++) kb[i].classList.toggle('secili', (+kb[i].dataset.k) === AYAR.kalite);
    $('ayarTitre').textContent = AYAR.titre ? 'Açık' : 'Kapalı';
    $('ayarTitre').classList.toggle('kapali', !AYAR.titre);
  }

  // ------------------------------------------------------------ oyun oturumu
  function baslangicYeri(sira) {
    var b = arazi.baslangic;
    var yerler = [[0, 0], [3.0, -1.6], [-3.0, -1.6], [6.0, -3.2], [-6.0, -3.2], [0, -4.6]];
    var y = yerler[sira % yerler.length];
    var sin = Math.sin(b.aci), cos = Math.cos(b.aci);
    return { x: b.x + cos * y[0] + sin * y[1], z: b.z - sin * y[0] + cos * y[1], aci: b.aci };
  }

  function oyuncuYap(o, sira) {
    var yer = baslangicYeri(sira);
    var arac = FZ.aracUret(yer.x, yer.z, yer.aci, o.lastik);
    FZ.aracKoy(arac, arazi, yer.x, yer.z, yer.aci);
    for (var i = 0; i < 4; i++) { arac.teker[i].sik = 0.096; arac.teker[i].temas = 1; }
    var benim = o.id === oturum.benimId;
    var gorsel = AR.aracGorsel(dunya.sahne, (o.renk | 0), benim);
    return {
      id: o.id, ad: o.ad || 'Sürücü', renk: ((o.renk | 0) % 7 + 7) % 7, benim: benim,
      lastik: FZ.LASTIKLER[o.lastik] ? o.lastik : 'karma',
      arac: arac, gorsel: gorsel, kapi: 0, bitis: 0, hedef: null, gorunur: true
    };
  }

  function oyuncuBul(id) {
    if (!oturum) return null;
    for (var i = 0; i < oturum.oyuncular.length; i++) if (oturum.oyuncular[i].id === id) return oturum.oyuncular[i];
    return null;
  }

  function oyuncuEkle(o) {
    if (!oturum) return null;
    var p = oyuncuYap(o, oturum.oyuncular.length);
    p.arac.y = arazi.yukseklik(p.arac.x, p.arac.z) + 0.86;
    oturum.oyuncular.push(p);
    return p;
  }

  function oyuncuCikar(id) {
    if (!oturum) return;
    for (var i = 0; i < oturum.oyuncular.length; i++) {
      if (oturum.oyuncular[i].id === id) {
        AR.yok(oturum.oyuncular[i].gorsel);
        oturum.oyuncular.splice(i, 1);
        return;
      }
    }
  }

  function oyuncuSenkron(liste) {
    if (!oturum || !Array.isArray(liste)) return;
    // silinenler
    for (var i = oturum.oyuncular.length - 1; i >= 0; i--) {
      var p = oturum.oyuncular[i];
      var varMi = false;
      for (var j = 0; j < liste.length; j++) if (liste[j].id === p.id) varMi = true;
      if (!varMi && !p.benim) { AR.yok(p.gorsel); oturum.oyuncular.splice(i, 1); }
    }
    // yeni gelenler
    for (var k = 0; k < liste.length; k++) {
      if (!oyuncuBul(liste[k].id)) oyuncuEkle(liste[k]);
    }
  }

  function oyunKapat() {
    try { SES.guncelle(null); SES.korna(false); SES.vinc(false); } catch (e) { }
    if (oturum && oturum.oyuncular) {
      for (var i = 0; i < oturum.oyuncular.length; i++) AR.yok(oturum.oyuncular[i].gorsel);
    }
    if (dunya) DY.yokEt(dunya);
    dunya = null; arazi = null; oturum = null; benimOyuncu = null;
    miniZemin = null; miniCtx = null;
    if (window.AG) AG.oyundanCikis();
  }

  function oyunBasla(konfig) {
    try { SES.baslat(); SES.seviyeAyarla(AYAR.ses ? AYAR.seviye : 0); } catch (e) { }
    oyunKapat();
    var harita = konfig.harita || 'kar';
    arazi = new FZ.Arazi(harita, konfig.tohum || 1);
    dunya = DY.kur(renderer, arazi, AYAR.kalite, konfig.zaman);
    EF.izBaslat(dunya.sahne);
    EF.parcacikBaslat(dunya.sahne);
    EF.temizle();
    miniZemin = DY.miniCiz(arazi, 156);
    miniCtx = $('mini').getContext('2d');

    oturum = {
      harita: harita, mod: konfig.mod === 'yaris' ? 'yaris' : 'serbest',
      tohum: konfig.tohum || 1, zaman: konfig.zaman || 'gunduz',
      rol: konfig.rol || 'solo', benimId: konfig.benimId || 'yerel',
      oyuncular: [], kapiSira: 0, bitisMs: 0, yarisBitti: false, baslama: performance.now(), rekor: 0
    };
    var liste = konfig.oyuncular && konfig.oyuncular.length ? konfig.oyuncular : [{ id: oturum.benimId, ad: 'Sürücü', renk: 0 }];
    for (var i = 0; i < liste.length; i++) oturum.oyuncular.push(oyuncuYap(liste[i], i));
    benimOyuncu = oyuncuBul(oturum.benimId) || oturum.oyuncular[0];
    benimOyuncu.benim = true;

    kam.kurulu = false; kameraMod = 0; kam.sars = 0;
    DY.kapiVurgula(dunya, oturum.mod === 'yaris' ? 0 : -1);
    if (oturum.mod === 'yaris') {
      rekorKey = 'rekor_' + harita;
      oturum.rekor = +ayarOku(rekorKey, '0') || 0;
    }
    $('menu').classList.add('gizli');
    $('durak').classList.add('gizli');
    $('lobi').classList.add('gizli');
    $('hud').classList.remove('gizli');
    $('yarisKutu').classList.toggle('gizli', oturum.mod !== 'yaris');
    $('oyuncuListe').classList.toggle('gizli', oturum.rol === 'solo');
    giris.gaz = 0; giris.fren = 0; giris.direksiyon = 0; giris.elFreni = false; giris.vinc = false;
    $('vincBtn').classList.remove('aktif');
    $('elFreniBtn').classList.remove('basili');
    $('gazAlan').classList.remove('basili');
    $('frenAlan').classList.remove('basili');
    $('direksiyonTopuz').style.left = '50%';
    hudSon = { hiz: -1, vites: '', zaman: 0, liste: 0, mini: 0 };
    ekran = 'oyun';
    sonKare = performance.now(); akkum = 0; mesajSayac = 0;
    $('hudMesaj').classList.remove('gorunur');
    hudGuncelle(true);
  }

  function duraklat() {
    if (ekran !== 'oyun' || !oturum) return;
    ekran = 'durak';
    $('durak').classList.remove('gizli');
    $('durakBilgi').textContent = HARITA_AD[oturum.harita] + ' · ' + (ZAMAN_AD[oturum.zaman] || '') + ' · ' +
      (oturum.mod === 'yaris' ? 'Meydan Okuma' : 'Serbest Sürüş') +
      (oturum.rol !== 'solo' ? ' · Çok Oyunculu' : '');
    $('yenidenBtn').classList.toggle('gizli', oturum.rol !== 'solo');
    try { SES.guncelle(null); SES.korna(false); SES.vinc(false); } catch (e) { }
  }

  function devamEt() {
    if (ekran !== 'durak') return;
    $('durak').classList.add('gizli');
    ekran = 'oyun';
    sonKare = performance.now();
  }

  function yenidenBaslat() {
    if (!oturum) return;
    var k = oturum;
    var liste = [];
    for (var i = 0; i < k.oyuncular.length; i++) liste.push({ id: k.oyuncular[i].id, ad: k.oyuncular[i].ad, renk: k.oyuncular[i].renk });
    oyunBasla({ harita: k.harita, mod: k.mod, tohum: k.tohum, oyuncular: liste, rol: k.rol, benimId: k.benimId });
  }

  function anaMenuyeDon() {
    var rol = oturum ? oturum.rol : 'solo';
    oyunKapat();
    if (rol !== 'solo') { try { AG.odaKes(); } catch (e) { } }
    menuAc();
  }

  // ------------------------------------------------------------ oyun döngüsü
  function dongu(simdi) {
    requestAnimationFrame(dongu);
    var dt = (simdi - sonKare) / 1000;
    if (!isFinite(dt) || dt < 0) dt = 0.016;
    if (dt > 0.05) dt = 0.05;
    sonKare = simdi;
    if (!renderer || !dunya) return;
    if (ekran === 'oyun' && oturum && benimOyuncu) {
      if (!engelAcik) oyunAdim(dt);
      kameraGuncelle(dt);
      renderer.render(dunya.sahne, kamera);
    } else if (ekran === 'durak' && oturum) {
      renderer.render(dunya.sahne, kamera);
    }
  }

  function klavyeGirdi() {
    var d = 0;
    if (klavye.sol) d -= 1;
    if (klavye.sag) d += 1;
    return { gaz: klavye.gaz, fren: klavye.fren, direksiyon: d, elFreni: klavye.elFreni, korna: klavye.korna };
  }

  function oyunAdim(dt) {
    zaman += dt;
    var kl = klavyeGirdi();
    var girdi = {
      gaz: Math.max(giris.gaz, kl.gaz),
      fren: Math.max(giris.fren, kl.fren),
      direksiyon: Math.max(-1, Math.min(1, giris.direksiyon + kl.direksiyon)),
      elFreni: giris.elFreni || kl.elFreni,
      vinc: giris.vinc
    };
    var a = benimOyuncu.arac;

    // ---- fizik (2 alt adım)
    FZ.adim(a, arazi, dt / 2, girdi);
    FZ.adim(a, arazi, dt / 2, girdi);

    // ---- çarpma geri bildirimi
    if (a.carpma > 1.2) {
      SES.carpma(Math.min(1, a.carpma / 8));
      kam.sars = Math.min(1.2, a.carpma / 9);
      if (a.carpma > 2.5) titret();
    }

    // ---- vinç bağlanamadı uyarısı
    if (giris.vinc && !a.vinc.aktif && a.vinc.aktif === 0) {
      if (vincUyari === 0) vincUyari = zaman;
      else if (zaman - vincUyari > 0.7) {
        vincUyari = 0;
        bildirim('Yakında ağaç yok — ağaca doğru yaklaş', 'uyari');
      }
    } else vincUyari = 0;

    // ---- ses
    SES.guncelle({
      devir: a.devir, gaz: girdi.gaz, hizKm: a.hizKm, yuzey: a.yuzey,
      kayma: a.kayma, vites: a.vites, dt: dt, vinc: a.vinc.aktif
    });
    if (kornaSayac > 0) kornaSayac = Math.max(0, kornaSayac - dt);
    SES.korna(!!(giris.korna || kl.korna) || kornaSayac > 0);
    SES.vinc(!!a.vinc.aktif);

    // ---- kapılar (meydan okuma)
    if (oturum.mod === 'yaris' && !oturum.yarisBitti) {
      var k = arazi.kapilar[oturum.kapiSira];
      if (k) {
        var kdx = a.x - k.x, kdz = a.z - k.z;
        if (kdx * kdx + kdz * kdz < k.r * k.r) {
          oturum.kapiSira++;
          benimOyuncu.kapi = oturum.kapiSira;
          SES.tik();
          DY.kapiVurgula(dunya, oturum.kapiSira);
          if (oturum.kapiSira >= arazi.kapilar.length) yarisBitir();
          else mesajGoster('KAPI ' + oturum.kapiSira + ' / ' + arazi.kapilar.length, 1.1);
        }
      }
    }

    // ---- uzak oyuncular + görseller + efektler
    for (var j = 0; j < oturum.oyuncular.length; j++) {
      var p = oturum.oyuncular[j];
      if (!p.benim) uzakGuncelle(p, dt);
      if (!p.benim && !p.gorunur) continue;
      AR.guncelle(p.gorsel, p.arac, dt);
      efektler(p, dt);
    }
    EF.parcacikGuncelle(dt);
    DY.guncelle(dunya, kamera, dt);

    // ---- ağ: durum yayını
    if (oturum.rol !== 'solo') {
      AG.durumGonder({
        x: a.x, y: a.y, z: a.z, q: a.q, hizKm: a.hizKm,
        sc: a.direksiyonAci, kapi: oturum.kapiSira, fren: a.frenIsik, vites: a.vites
      });
    }

    // ---- HUD
    if (mesajSayac > 0) {
      mesajSayac -= dt;
      if (mesajSayac <= 0) $('hudMesaj').classList.remove('gorunur');
    }
    hudGuncelle(false);
  }

  function yarisBitir() {
    oturum.yarisBitti = true;
    oturum.bitisMs = performance.now() - oturum.baslama;
    var yeniRekor = false;
    if (oturum.rol === 'solo') {
      if (!oturum.rekor || oturum.bitisMs < oturum.rekor) {
        oturum.rekor = oturum.bitisMs;
        ayarYaz(rekorKey, String(Math.round(oturum.bitisMs)));
        yeniRekor = true;
      }
    } else {
      AG.bitisSure(oturum.bitisMs);
    }
    mesajGoster('BİTİRDİN!\n' + sureMetin(oturum.bitisMs) + (yeniRekor ? '\nYENİ REKOR!' : ''), 4.2);
    SES.tik();
    titret();
  }

  function uzakGuncelle(p, dt) {
    var h = p.hedef;
    var a = p.arac;
    if (!h) return;
    var yas = (performance.now() - h.t) / 1000;
    p.gorunur = yas < 3.0;
    p.gorsel.grup.visible = p.gorunur;
    if (!p.gorunur) return;
    var kf = 1 - Math.exp(-dt * 10);
    a.x += (h.p[0] - a.x) * kf;
    a.y += (h.p[1] - a.y) * kf;
    a.z += (h.p[2] - a.z) * kf;
    var q = a.q, hq = h.q;
    var nokta = q[0] * hq[0] + q[1] * hq[1] + q[2] * hq[2] + q[3] * hq[3];
    var isaret = nokta < 0 ? -1 : 1;
    for (var k = 0; k < 4; k++) q[k] += (hq[k] * isaret - q[k]) * kf;
    var l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1;
    q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l;
    a.hizKm = h.h || 0;
    a.direksiyonAci = h.s || 0;
    a.frenIsik = h.f ? 1 : 0;
    a.vites = h.v || 1;
    a.tekerDon = (a.tekerDon || 0) + (a.hizKm / 3.6 / FZ.ARAC.tekerR) * dt;
    for (var i = 0; i < 4; i++) a.teker[i].don = a.tekerDon;
    p.kapi = h.k | 0;
  }

  function efektler(p, dt) {
    var a = p.arac, g = p.gorsel;
    var hiz = a.hizKm / 3.6;
    for (var i = 0; i < 4; i++) {
      var t = a.teker[i];
      if (!t.temas) { g.izSon[i] = null; continue; }
      var yerel = FZ.qdondur(a.q, t.x, -0.80, t.z);
      var wx = a.x + yerel[0], wz = a.z + yerel[2];
      var wy = arazi.yukseklik(wx, wz) + 0.055;
      var yz = arazi.yuzey(wx, wz);
      var tip = FZ.YUZEYLER[yz].iz;
      if (tip > 0 && hiz > 1.5) {
        var son = g.izSon[i];
        if (son) {
          var ddx = wx - son[0], ddz = wz - son[2];
          if (ddx * ddx + ddz * ddz > 0.4) {
            EF.izEkle(son[0], son[1], son[2], wx, wy, wz, 0.30, tip);
            g.izSon[i] = [wx, wy, wz];
          }
        } else g.izSon[i] = [wx, wy, wz];
      } else g.izSon[i] = null;
    }
    // toz / kar / çamur sıçraması
    var kay = a.tekerKayma || a.kayma || 0;
    var yz2 = a.yuzey;
    var izTip = FZ.YUZEYLER[yz2].iz;
    if ((kay > 0.12 || (hiz > 8 && izTip > 0)) && Math.random() < (p.benim ? 0.75 : 0.4)) {
      var i2 = 2 + (Math.random() < 0.5 ? 0 : 1);
      var t2 = a.teker[i2];
      var y2 = FZ.qdondur(a.q, t2.x, -0.8, t2.z);
      var px = a.x + y2[0], pz = a.z + y2[2];
      var py = arazi.yukseklik(px, pz) + 0.15;
      var ileri = FZ.qdondur(a.q, 0, 0, 1);
      var renk;
      if (yz2 === FZ.YUZEY.KAR || yz2 === FZ.YUZEY.KAR_YOL) renk = [0.92, 0.95, 1.0];
      else if (yz2 === FZ.YUZEY.SU) renk = [0.25, 0.2, 0.14];
      else if (yz2 === FZ.YUZEY.CAMUR) renk = [0.24, 0.16, 0.1];
      else renk = [0.5, 0.45, 0.38];
      var guc = 0.2 + Math.random() * 0.35 + kay * 0.5;
      EF.parcacikAt(
        px, py, pz,
        -ileri[0] * hiz * 0.22 * guc + (Math.random() - 0.5) * 2,
        1.1 + Math.random() * 2.4 * guc,
        -ileri[2] * hiz * 0.22 * guc + (Math.random() - 0.5) * 2,
        renk[0], renk[1], renk[2], 0.5 + Math.random() * 0.55);
    }
    // egzoz dumanı
    if (p.benim && a.girisGaz > 0.55) {
      g.egzozSayac -= dt;
      if (g.egzozSayac <= 0) {
        g.egzozSayac = 0.07;
        var e = FZ.qdondur(a.q, -0.55, -0.5, -2.3);
        EF.parcacikAt(a.x + e[0], a.y + e[1], a.z + e[2],
          (Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 0.7, (Math.random() - 0.5) * 0.6,
          0.4, 0.42, 0.45, 0.7);
      }
    }
  }

  // ------------------------------------------------------------ kamera
  function kameraGuncelle(dt) {
    if (!benimOyuncu) return;
    var a = benimOyuncu.arac;
    var ileri = FZ.qdondur(a.q, 0, 0, 1);
    var hizK = Math.min(1, a.hizKm / 130);
    if (kameraMod === 1) {
      var k = FZ.qdondur(a.q, 0, 0.62, 0.42);
      kamera.position.set(a.x + k[0], a.y + k[1], a.z + k[2]);
      kamera.lookAt(a.x + ileri[0] * 30, a.y + 0.4 + ileri[1] * 30, a.z + ileri[2] * 30);
    } else {
      var mesafe = (kameraMod === 2 ? 12.5 : 7.4) + hizK * 3.2;
      var yuk = (kameraMod === 2 ? 5.4 : 3.1) + hizK * 0.6;
      var hx = a.x - ileri[0] * mesafe, hz = a.z - ileri[2] * mesafe;
      var hy = a.y + yuk;
      if (!kam.kurulu) { kam.x = hx; kam.y = hy; kam.z = hz; kam.kurulu = true; }
      var kf = 1 - Math.exp(-dt * 5.2);
      kam.x += (hx - kam.x) * kf; kam.z += (hz - kam.z) * kf; kam.y += (hy - kam.y) * kf;
      var zemin = arazi.yukseklik(kam.x, kam.z) + 1.3;
      if (kam.y < zemin) kam.y = zemin;
      var sx = 0, sy = 0;
      if (kam.sars > 0.001) {
        sx = (Math.random() - 0.5) * kam.sars * 0.45;
        sy = (Math.random() - 0.5) * kam.sars * 0.45;
        kam.sars *= Math.exp(-dt * 5);
      }
      kamera.position.set(kam.x + sx, kam.y + sy, kam.z);
      kamera.lookAt(a.x + ileri[0] * 2.4, a.y + 1.15, a.z + ileri[2] * 2.4);
    }
    var fov = 64 + hizK * 11;
    if (Math.abs(kamera.fov - fov) > 0.05) { kamera.fov = fov; kamera.updateProjectionMatrix(); }
    DY.gunesTasi(dunya, a.x, a.y, a.z);
  }

  function kameraDegistir() {
    if (ekran !== 'oyun') return;
    kameraMod = (kameraMod + 1) % 3;
    bildirim(kameraMod === 0 ? 'Takip kamerası' : (kameraMod === 1 ? 'Kaput kamerası' : 'Uzak kamera'));
  }

  // ------------------------------------------------------------ HUD
  function hudGuncelle(zorla) {
    if (!oturum || !benimOyuncu) return;
    var a = benimOyuncu.arac;
    var hiz = Math.round(a.hizKm);
    if (zorla || hiz !== hudSon.hiz) { $('hizDeger').textContent = hiz; hudSon.hiz = hiz; }
    var v = a.vites < 0 ? 'R' : String(a.vites);
    if (zorla || v !== hudSon.vites) {
      var el = $('vitesDeger');
      el.textContent = v;
      el.classList.toggle('geri', a.vites < 0);
      hudSon.vites = v;
    }
    var yuzde = Math.max(4, Math.min(100, a.devir / 6500 * 100));
    $('devirDolgu').style.width = yuzde.toFixed(0) + '%';

    if (oturum.mod === 'yaris') {
      var t = oturum.yarisBitti ? oturum.bitisMs : (performance.now() - oturum.baslama);
      $('sureBilgi').textContent = sureMetin(t);
      $('kapiBilgi').textContent = 'KAPI ' + oturum.kapiSira + '/' + arazi.kapilar.length;
      $('rekorBilgi').textContent = oturum.rekor ? ('Rekor: ' + sureMetin(oturum.rekor)) : 'Rekor yok';
    }

    hudSon.zaman += 1;
    if (hudSon.zaman % 18 === 0 || zorla) {
      // oyuncu listesi (çok oyunculu): yarışta kapı sayısına, serbestte hıza göre sıralı
      if (oturum.rol !== 'solo') {
        var yarisMi = oturum.mod === 'yaris';
        var sira = oturum.oyuncular.slice().sort(function (x, y) {
          if (yarisMi) return (y.kapi | 0) - (x.kapi | 0);
          return (y.arac.hizKm || 0) - (x.arac.hizKm || 0);
        });
        var h = '';
        for (var i = 0; i < sira.length; i++) {
          var p = sira[i];
          var ek = yarisMi
            ? ((p.kapi | 0) + '/' + arazi.kapilar.length + (p.bitis ? ' · ' + sureMetin(p.bitis) : ''))
            : (Math.round(p.arac.hizKm || 0) + ' km/s');
          h += '<div class="liste-satir"><span class="liste-nokta" style="background:' + RENK_HEX[p.renk % 7] + '"></span>'
            + kacis(p.ad) + (p.benim ? ' (sen)' : '') + ' · ' + ek + '</div>';
        }
        $('oyuncuListe').innerHTML = h;
      }
    }
    if (hudSon.zaman % 2 === 0 || zorla) miniCiz(hudSon.zaman);
  }

  function miniCiz() {
    var ctx = miniCtx;
    if (!ctx || !miniZemin) return;
    var B = 156;
    ctx.clearRect(0, 0, B, B);
    ctx.globalAlpha = 1;
    ctx.drawImage(miniZemin, 0, 0);
    var k = B / arazi.boyut, yar = arazi.yarim;
    if (oturum.mod === 'yaris') {
      for (var i = 0; i < arazi.kapilar.length; i++) {
        var kp = arazi.kapilar[i];
        ctx.beginPath();
        ctx.arc((kp.x + yar) * k, (kp.z + yar) * k, i === oturum.kapiSira ? 4.5 : 2.6, 0, 6.3);
        ctx.fillStyle = i === oturum.kapiSira ? '#ff8a2a' : (i < oturum.kapiSira ? '#22c55e' : 'rgba(255,138,42,.45)');
        ctx.fill();
      }
    }
    for (var j = 0; j < oturum.oyuncular.length; j++) {
      var p = oturum.oyuncular[j];
      if (!p.gorunur && !p.benim) continue;
      var x = (p.arac.x + yar) * k, z = (p.arac.z + yar) * k;
      ctx.beginPath();
      ctx.arc(x, z, p.benim ? 4 : 3.2, 0, 6.3);
      ctx.fillStyle = RENK_HEX[p.renk % 7];
      ctx.fill();
      ctx.lineWidth = p.benim ? 1.6 : 1;
      ctx.strokeStyle = p.benim ? '#ffffff' : 'rgba(0,0,0,.7)';
      ctx.stroke();
    }
  }

  // ------------------------------------------------------------ sıfırla / vinç / korna
  function sifirla() {
    if (!oturum || !benimOyuncu) return;
    var b = arazi.baslangic;
    FZ.aracKoy(benimOyuncu.arac, arazi, b.x, b.z, b.aci);
    for (var i = 0; i < 4; i++) { benimOyuncu.arac.teker[i].sik = 0.096; }
    giris.vinc = false; giris.elFreni = false; giris.gaz = 0; giris.fren = 0;
    $('vincBtn').classList.remove('aktif');
    kam.kurulu = false;
    bildirim('Araç başlangıca alındı');
    if (oturum.mod === 'yaris' && !oturum.yarisBitti) {
      oturum.kapiSira = 0; benimOyuncu.kapi = 0;
      DY.kapiVurgula(dunya, 0);
      oturum.baslama = performance.now();
    }
  }

  function vincDegistir() {
    if (ekran !== 'oyun' || !benimOyuncu) return;
    giris.vinc = !giris.vinc;
    $('vincBtn').classList.toggle('aktif', giris.vinc);
    vincUyari = 0;
    SES.tik();
  }

  function kornaBas() {
    giris.korna = true;
    $('kornaBtn').classList.add('basili');
    if (ekran === 'oyun') { try { AG.korna(); } catch (e) { } }
  }
  function kornaBit() {
    giris.korna = false;
    $('kornaBtn').classList.remove('basili');
  }

  // ------------------------------------------------------------ ağ mesajları (oyun içi)
  function mesajGeldi(id, m) {
    if (!m) return;
    // sohbet lobide de (oyun başlamadan) çalışır
    if (m.t === 's') {
      sohbetEkle(m.ad || 'Oyuncu', m.m, false);
      if (!sohbetAcik) bildirim((m.ad || 'Oyuncu') + ': ' + m.m);
      return;
    }
    if (!oturum) return;
    var p = oyuncuBul(id);
    if (m.t === 'd') {
      if (!p) p = oyuncuEkle({ id: id, ad: m.ad || 'Sürücü', renk: m.renk | 0 });
      if (!p || p.benim) return;
      p.hedef = { p: m.p, q: m.q, h: m.h, s: m.s, k: m.k, f: m.f, v: m.v, t: performance.now() };
      p.kapi = m.k | 0;
    } else if (m.t === 'h') {
      if (p && !p.benim) SES.carpma(0.05);   // uzaktan korna: kısa bip
      try { kornaUzaktan(); } catch (e) { }
    } else if (m.t === 'b') {
      if (p && !p.benim) p.bitis = m.ms | 0;
    } else if (m.t === 'gitti') {
      oyuncuCikar(m.i);
    }
  }

  function kornaUzaktan() {
    try { SES.korna(true); kornaSayac = 0.5; } catch (e) { }
  }

  // ------------------------------------------------------------ arayüz olayları
  function basiliTut(el, bas, birak) {
    if (!el) return;
    var aktif = false;
    function b(e) {
      e.preventDefault();
      if (aktif) return;
      aktif = true;
      el.classList.add('basili');
      try { if (el.setPointerCapture && e.pointerId !== undefined) el.setPointerCapture(e.pointerId); } catch (x) { }
      if (bas) bas(e);
    }
    function s(e) {
      if (!aktif) return;
      aktif = false;
      el.classList.remove('basili');
      if (birak) birak(e);
    }
    el.addEventListener('pointerdown', b);
    el.addEventListener('pointerup', s);
    el.addEventListener('pointercancel', s);
    el.addEventListener('lostpointercapture', s);
  }

  function olaylariBagla() {
    // menü gezinme
    document.querySelectorAll('[data-git]').forEach(function (b) {
      b.addEventListener('click', function () { SES.tik(); menuGit(b.dataset.git); });
    });
    // harita kartları (seçilince önerilen zaman + lastik de ayarlanır)
    document.querySelectorAll('.harita-kart').forEach(function (k) {
      k.addEventListener('click', function () {
        secili.harita = k.dataset.harita;
        document.querySelectorAll('.harita-kart').forEach(function (x) { x.classList.toggle('secili', x === k); });
        var on = HARITA_ONERI[secili.harita];
        if (on) { secili.zaman = on.zaman; secili.lastik = on.lastik; segSync(); }
        SES.tik();
      });
    });
    // lastik
    ['#lastikSec', '#cokLastikSec'].forEach(function (sec) {
      document.querySelectorAll(sec + ' .seg-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          secili.lastik = b.dataset.l || 'karma';
          segSync();
          SES.tik();
        });
      });
    });
    // zaman
    document.querySelectorAll('#zamanSec .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        secili.zaman = b.dataset.z || 'gunduz';
        segSync();
        SES.tik();
      });
    });
    // sohbet
    $('sohbetBtn').addEventListener('click', function () { SES.tik(); sohbetAc(); });
    $('lobiSohbet').addEventListener('click', function () { SES.tik(); sohbetAc(); });
    $('sohbetKapat').addEventListener('click', function () { SES.tik(); sohbetKapatPanel(); });
    $('sohbetGonder').addEventListener('click', function () { sohbetGonder(); });
    $('sohbetGiris').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); sohbetGonder(); }
    });
    $('durakAyar').addEventListener('click', function () { SES.tik(); ayarAc(); });
    // mod
    document.querySelectorAll('#modSec .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        secili.mod = b.dataset.mod;
        document.querySelectorAll('#modSec .seg-btn').forEach(function (x) { x.classList.toggle('secili', x === b); });
        SES.tik();
      });
    });
    // renk
    document.querySelectorAll('#renkSec .renk-nokta').forEach(function (b) {
      b.addEventListener('click', function () {
        secili.renk = +b.dataset.renk;
        document.querySelectorAll('#renkSec .renk-nokta').forEach(function (x) { x.classList.toggle('secili', x === b); });
        SES.tik();
      });
    });
    $('tekBasla').addEventListener('click', function () {
      SES.baslat(); SES.tik();
      var tohum = ((Math.random() * 1e9) | 0) + 1;
      var id = AG.benimId() || 'yerel';
      AG.renkAyarla(secili.renk);
      AG.lastikAyarla(secili.lastik);
      oyunBasla({
        harita: secili.harita, mod: secili.mod, tohum: tohum, zaman: secili.zaman,
        oyuncular: [{ id: id, ad: AG.isim(), renk: secili.renk, lastik: secili.lastik }],
        rol: 'solo', benimId: id
      });
    });

    // ayarlar
    $('ayarAc').addEventListener('click', function () { ayarAc(); SES.tik(); });
    $('ayarKapat').addEventListener('click', function () { ayarKapat(); SES.tik(); });
    $('ayarSes').addEventListener('click', function () {
      AYAR.ses = AYAR.ses ? 0 : 1;
      ayarYaz('ses', String(AYAR.ses));
      try { SES.seviyeAyarla(AYAR.ses ? AYAR.seviye : 0); } catch (e) { }
      ayarYansit();
    });
    $('ayarSeviye').addEventListener('input', function () {
      AYAR.seviye = (+$('ayarSeviye').value) / 100;
      ayarYaz('seviye', String(AYAR.seviye));
      try { SES.seviyeAyarla(AYAR.ses ? AYAR.seviye : 0); } catch (e) { }
    });
    document.querySelectorAll('#ayarKalite .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        AYAR.kalite = +b.dataset.k;
        ayarYaz('kalite', String(AYAR.kalite));
        ayarYansit();
        kaliteUygula();
      });
    });
    $('ayarTitre').addEventListener('click', function () {
      AYAR.titre = AYAR.titre ? 0 : 1;
      ayarYaz('titre', String(AYAR.titre));
      ayarYansit();
    });

    // güncelleme
    $('guncelleDenetle').addEventListener('click', function () {
      bildirim('Güncelleme denetleniyor…');
      try { OR.guncellemeDenetle(); } catch (e) { }
    });
    $('guncIndir').addEventListener('click', function () {
      try { OR.guncellemeIndir(); } catch (e) { }
    });
    $('guncDenetle').addEventListener('click', function () {
      bildirim('Yeniden denetleniyor…');
      try { OR.guncellemeDenetle(); } catch (e) { }
    });

    // çok oyunculu
    $('isimGiris').addEventListener('change', function () {
      var v = $('isimGiris').value.trim() || 'Sürücü';
      $('isimGiris').value = v;
      AG.isimAyarla(v);
      ayarYaz('ad', v);
    });
    document.querySelectorAll('#odaHaritaSec .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        odaSec.harita = b.dataset.harita;
        document.querySelectorAll('#odaHaritaSec .seg-btn').forEach(function (x) { x.classList.toggle('secili', x === b); });
        var on = HARITA_ONERI[odaSec.harita];
        if (on) { odaSec.zaman = on.zaman; odaZamanSync(); }
      });
    });
    document.querySelectorAll('#odaModSec .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        odaSec.mod = b.dataset.mod;
        document.querySelectorAll('#odaModSec .seg-btn').forEach(function (x) { x.classList.toggle('secili', x === b); });
      });
    });
    document.querySelectorAll('#odaZamanSec .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        odaSec.zaman = b.dataset.z || 'gunduz';
        odaZamanSync();
        SES.tik();
      });
    });
    $('odaKurBtn').addEventListener('click', function () {
      SES.baslat(); SES.tik();
      var v = $('isimGiris').value.trim() || 'Sürücü';
      AG.isimAyarla(v);
      AG.renkAyarla(secili.renk);
      AG.lastikAyarla(secili.lastik);
      var tohum = ((Math.random() * 1e9) | 0) + 1;
      AG.odaKur(odaSec.harita, odaSec.mod, tohum, odaSec.zaman);
    });
    $('odaTaramaBtn').addEventListener('click', function () {
      SES.baslat(); SES.tik();
      $('odaListe').innerHTML = '<div class="oda-bos">Taranıyor… (aynı Wi‑Fi ağında olmalısınız)</div>';
      AG.tara();
      setTimeout(function () {
        if ($('odaListe').querySelector('.oda-bos') && /Taranıyor/.test($('odaListe').innerHTML)) {
          $('odaListe').innerHTML = '<div class="oda-bos">Oda bulunamadı. Oda sahibi “Oda Kur”a bastı mı? Aynı ağda mısınız? Wi‑Fi Direct dene.</div>';
        }
      }, 4500);
    });
    $('odaListe').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.oda-item') : null;
      if (!b) return;
      SES.baslat(); SES.tik();
      AG.renkAyarla(secili.renk);
      AG.lastikAyarla(secili.lastik);
      var v = $('isimGiris').value.trim() || 'Sürücü';
      AG.isimAyarla(v);
      AG.katil(b.dataset.ip, +b.dataset.port);
      bildirim('Odaya bağlanılıyor…');
    });
    $('wifiTaraBtn').addEventListener('click', function () {
      SES.tik();
      $('wifiDurum').textContent = 'Taranıyor…';
      try { OR.wifiTarama(); } catch (e) { }
    });
    $('wifiKesBtn').addEventListener('click', function () { try { OR.wifiKes(); } catch (e) { } });
    $('wifiListe').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.oda-item') : null;
      if (!b) return;
      SES.tik();
      try { OR.wifiBaglan(b.dataset.mac); } catch (x) { }
    });
    $('lobiBasla').addEventListener('click', function () {
      SES.tik();
      var konfig = AG.basla();
      if (konfig) oyunBasla(konfig);
    });
    $('lobiAyril').addEventListener('click', function () {
      AG.odaKes();
      $('lobi').classList.add('gizli');
    });

    // HUD düğmeleri
    $('duraklatBtn').addEventListener('click', function () { SES.tik(); duraklat(); });
    $('kameraBtn').addEventListener('click', function () { SES.tik(); kameraDegistir(); });
    $('sifirlaBtn').addEventListener('click', function () { SES.tik(); sifirla(); });
    $('vincBtn').addEventListener('click', function () { vincDegistir(); });
    basiliTut($('kornaBtn'), kornaBas, kornaBit);

    // pedallar
    basiliTut($('gazAlan'), function () { giris.gaz = 1; }, function () { giris.gaz = 0; });
    basiliTut($('frenAlan'), function () { giris.fren = 1; }, function () { giris.fren = 0; });
    basiliTut($('elFreniBtn'), function () { giris.elFreni = true; }, function () { giris.elFreni = false; });

    // direksiyon alanı
    var dAlan = $('direksiyonAlan'), dTopuz = $('direksiyonTopuz');
    function dGuncelle(e) {
      var r = dAlan.getBoundingClientRect();
      var merkez = r.left + r.width / 2;
      var yari = r.width * 0.36;
      var v = Math.max(-1, Math.min(1, (e.clientX - merkez) / yari));
      giris.direksiyon = v;
      dTopuz.style.left = (50 + v * 32) + '%';
    }
    dAlan.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      dAktifId = e.pointerId;
      try { dAlan.setPointerCapture(e.pointerId); } catch (x) { }
      dGuncelle(e);
    });
    dAlan.addEventListener('pointermove', function (e) { if (dAktifId === e.pointerId) dGuncelle(e); });
    function dBirak(e) {
      if (e && dAktifId !== null && e.pointerId !== undefined && e.pointerId !== dAktifId) return;
      dAktifId = null;
      giris.direksiyon = 0;
      dTopuz.style.left = '50%';
    }
    dAlan.addEventListener('pointerup', dBirak);
    dAlan.addEventListener('pointercancel', dBirak);
    dAlan.addEventListener('lostpointercapture', dBirak);

    // duraklat menüsü
    $('devamBtn').addEventListener('click', function () { SES.tik(); devamEt(); });
    $('yenidenBtn').addEventListener('click', function () { SES.tik(); yenidenBaslat(); });
    $('menuyeBtn').addEventListener('click', function () { SES.tik(); anaMenuyeDon(); });

    // klavye (masaüstü testi)
    window.addEventListener('keydown', function (e) {
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      var k = e.key;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') klavye.gaz = 1;
      else if (k === 'ArrowDown' || k === 's' || k === 'S') klavye.fren = 1;
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') klavye.sol = 1;
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') klavye.sag = 1;
      else if (k === ' ') { klavye.elFreni = true; e.preventDefault(); }
      else if (k === 'c' || k === 'C') kameraDegistir();
      else if (k === 'h' || k === 'H') { klavye.korna = true; kornaBas(); }
      else if (k === 'v' || k === 'V') vincDegistir();
      else if (k === 'r' || k === 'R') sifirla();
      else if (k === 'Enter') { if (ekran === 'oyun' && oturum && oturum.rol !== 'solo') { sohbetAc(); e.preventDefault(); } }
      else if (k === 'Escape') { if (ekran === 'oyun') duraklat(); else if (ekran === 'durak') devamEt(); }
    });
    window.addEventListener('keyup', function (e) {
      var k = e.key;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') klavye.gaz = 0;
      else if (k === 'ArrowDown' || k === 's' || k === 'S') klavye.fren = 0;
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') klavye.sol = 0;
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') klavye.sag = 0;
      else if (k === ' ') klavye.elFreni = false;
      else if (k === 'h' || k === 'H') { klavye.korna = false; kornaBit(); }
    });
  }

  // ------------------------------------------------------------ çok oyunculu arayüz
  function lobiGuncelle(d) {
    var lobi = $('lobi');
    if (!d || d.rol === 'yok') { lobi.classList.add('gizli'); return; }
    lobi.classList.remove('gizli');
    var adlar = [];
    for (var i = 0; i < d.oyuncular.length; i++) adlar.push(d.oyuncular[i].ad);
    if (d.rol === 'host') {
      $('lobiDurum').textContent = 'ODA AÇIK — ' + (d.oyuncular.length - 1) + ' oyuncu bağlı';
    } else {
      $('lobiDurum').textContent = 'Odaya bağlanılıyor…';
    }
    var h = '';
    for (var j = 0; j < d.oyuncular.length; j++) {
      var o = d.oyuncular[j];
      h += '<div class="lobi-satir"><span class="lobi-nokta" style="background:' + RENK_HEX[((o.renk | 0) % 7 + 7) % 7] + '"></span><b>' + kacis(o.ad) + '</b>'
        + (o.lastik && o.lastik !== 'karma' ? ' <span style="color:#93a6bf">· ' + (LASTIK_AD[o.lastik] || '') + ' lastik</span>' : '')
        + (o.id === AG.benimId() ? ' <span style="color:#93a6bf">(sen)</span>' : '')
        + (j === 0 ? ' <span style="color:#ffb26b">· oda sahibi</span>' : '')
        + '</div>';
    }
    $('lobiListe').innerHTML = h;
    $('lobiBasla').classList.toggle('gizli', d.rol !== 'host');
    $('lobiBekle').classList.toggle('gizli', d.rol === 'host');
    if (d.rol === 'host') {
      $('lobiBekle').textContent = d.oyuncular.length < 2
        ? 'Arkadaşının katılmasını bekle ya da tek başına başlat.'
        : 'Hazır! Başlat’a bas.';
    } else {
      var bagli = AG.durum().bagli;
      $('lobiBekle').textContent = bagli
        ? ('Oda: ' + (HARITA_AD[d.harita] || d.harita) + ' · ' + (ZAMAN_AD[d.zaman] || '') + ' · ' + (d.mod === 'yaris' ? 'Meydan Okuma' : 'Serbest') + ' — oda sahibinin başlatması bekleniyor…')
        : 'Bağlanılıyor…';
      if (bagli) $('lobiDurum').textContent = 'Odaya bağlandın ✓';
    }
  }

  function odalariCiz(liste) {
    var el = $('odaListe');
    if (!liste || !liste.length) {
      el.innerHTML = '<div class="oda-bos">Henüz oda görünmüyor… Oda sahibi “Oda Kur”a bassın.</div>';
      return;
    }
    var h = '';
    for (var i = 0; i < liste.length; i++) {
      var o = liste[i];
      h += '<button class="oda-item" data-ip="' + kacis(o.ip) + '" data-port="' + (o.port | 0) + '">'
        + '<span><b>' + kacis(o.ad || 'Oda') + '</b><small>' + (HARITA_AD[o.harita] || o.harita)
        + (o.zaman ? ' · ' + (ZAMAN_AD[o.zaman] || '') : '') + ' · '
        + (o.mod === 'yaris' ? 'Meydan Okuma' : 'Serbest') + ' · ' + (o.oyuncu | 0) + ' oyuncu</small></span>'
        + '<span class="oda-git">KATIL ›</span></button>';
    }
    el.innerHTML = h;
  }

  function wifiCiz(liste) {
    var el = $('wifiListe');
    if (!liste || !liste.length) { el.innerHTML = '<div class="oda-bos">Cihaz bulunamadı — “Cihaz Tara”ya bas.</div>'; return; }
    var h = '';
    for (var i = 0; i < liste.length; i++) {
      var d = liste[i];
      h += '<button class="oda-item" data-mac="' + kacis(d.mac) + '">'
        + '<span><b>' + kacis(d.ad || d.mac) + '</b><small>' + kacis(d.durum || '') + '</small></span>'
        + '<span class="oda-git">BAĞLAN ›</span></button>';
    }
    el.innerHTML = h;
  }

  function agGeriCagri() {
    AG.cb.odaDurum = function (d) {
      if (ekran === 'menu') lobiGuncelle(d);
      else if (ekran === 'oyun' && oturum && oturum.rol !== 'solo') oyuncuSenkron(d.oyuncular);
    };
    AG.cb.odalar = function (l) { odalariCiz(l); };
    AG.cb.wifiDurum = function (s) { $('wifiDurum').textContent = s; };
    AG.cb.wifiListe = function (l) { wifiCiz(l); };
    AG.cb.wifiGrup = function (ip) {
      if (!ip) return;
      bildirim('Wi‑Fi Direct grubu kuruldu: ' + ip);
      var d = AG.durum();
      if (d.rol === 'yok' || d.rol === 'istemci') {
        AG.renkAyarla(secili.renk);
        AG.lastikAyarla(secili.lastik);
        AG.katil(ip, 0);
        bildirim('Odacı aranıyor…');
      }
    };
    AG.cb.bilgi = function (sev, metin) { if (metin) bildirim(metin, sev === 'hata' ? 'hata' : (sev === 'uyari' ? 'uyari' : '')); };
    AG.cb.guncelleme = function (g) { guncellemeAc(g); };
    AG.cb.lobiHazir = function () { };
    AG.cb.basla = function (konfig) { oyunBasla(konfig); };
    AG.cb.hostGitti = function (oyundaydi) {
      if (ekran === 'oyun' || ekran === 'durak') {
        oyunKapat();
        menuAc();
      }
      $('lobi').classList.add('gizli');
      bildirim('Oda sahibi ayrıldı — oda kapandı', 'uyari');
    };
    AG.cb.reddedildi = function (m) {
      bildirim(m, 'uyari');
      try { AG.odaKes(); } catch (e) { }
    };
    AG.cb.mesaj = function (id, m) { mesajGeldi(id, m); };
  }

  // ------------------------------------------------------------ güncelleme kaplaması
  function guncellemeAc(g) {
    if (!g) return;
    engelAcik = true;
    $('guncSurum').textContent = 'v' + (g.ad || '');
    $('guncNotlar').textContent = g.notlar || '';
    $('guncelleme').classList.remove('gizli');
    try { SES.guncelle(null); SES.korna(false); SES.vinc(false); } catch (e) { }
  }

  // ------------------------------------------------------------ pencere / başlatma
  function pixelOran() {
    var dpr = window.devicePixelRatio || 1;
    if (AYAR.kalite >= 2) return Math.min(dpr, 2);
    if (AYAR.kalite === 1) return Math.min(dpr, 1.25);
    return 1;
  }

  function pencereBoyut() {
    var w = window.innerWidth, h = window.innerHeight;
    if (renderer) {
      renderer.setPixelRatio(pixelOran());
      renderer.setSize(w, h, false);
    }
    if (kamera) {
      kamera.aspect = w / Math.max(1, h);
      kamera.updateProjectionMatrix();
    }
  }

  function baslat() {
    try {
      if (window.OR) {
        var b = JSON.parse(OR.bilgi());
        if (b) {
          bilgi.surum = b.surum || bilgi.surum; bilgi.kod = b.kod || bilgi.kod;
          bilgi.oyuncuAdi = b.oyuncuAdi || bilgi.oyuncuAdi; bilgi.oyunId = b.oyunId || bilgi.oyunId;
          if (b.guncelleme) { try { guncellemeAc(JSON.parse(b.guncelleme)); } catch (e2) { } }
        }
      }
    } catch (e) { }
    AYAR.ses = +ayarOku('ses', '1');
    AYAR.seviye = +ayarOku('seviye', '0.8');
    AYAR.kalite = +ayarOku('kalite', '2');
    AYAR.titre = +ayarOku('titre', '1');
    if (!isFinite(AYAR.seviye)) AYAR.seviye = 0.8;

    AG.kur();
    var ad = ayarOku('ad', bilgi.oyuncuAdi || 'Sürücü');
    if (ad) { AG.isimAyarla(ad); bilgi.oyuncuAdi = ad; }
    $('isimGiris').value = AG.isim();
    $('surumYazi').textContent = 'sürüm ' + bilgi.surum + ' (' + bilgi.kod + ')';

    try {
      renderer = new T.WebGLRenderer({ canvas: $('tuval'), antialias: true, powerPreference: 'high-performance' });
    } catch (e) {
      $('yukYazi').textContent = 'WebGL başlatılamadı: ' + e.message;
      return;
    }
    renderer.setPixelRatio(pixelOran());
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    if (T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
    kamera = new T.PerspectiveCamera(66, window.innerWidth / Math.max(1, window.innerHeight), 0.3, 1500);

    window.addEventListener('resize', pencereBoyut);
    window.addEventListener('orientationchange', function () { setTimeout(pencereBoyut, 250); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && ekran === 'oyun') duraklat();
    });

    olaylariBagla();
    agGeriCagri();
    pencereBoyut();

    $('yukDolgu').style.width = '100%';
    $('yukleniyor').classList.add('gizli');
    menuAc();
    sonKare = performance.now();
    requestAnimationFrame(dongu);

    // Güncelleme kaplaması: ağ denetimi arka planda biter; kaplama gelince açılır.
    // (Açılışta JS hazır olmadan gönderilen olay kaybolabilir → 4 sn'de bir köprüden yokla.)
    setInterval(function () {
      if (engelAcik || !window.OR) return;
      try {
        var b = JSON.parse(OR.bilgi());
        if (b && b.guncelleme) guncellemeAc(JSON.parse(b.guncelleme));
      } catch (e) { }
    }, 4000);
  }

  // ------------------------------------------------------------ Android köprüsü
  window.__or = {
    olay: function (tur, veri) { try { AG.olay(tur, veri); } catch (e) { } },
    geri: function () {
      if (engelAcik) return true;                    // güncelleme kaplaması kapanmaz
      if (sohbetAcik) { sohbetKapatPanel(); return true; }
      if (ayarAcik) { ayarKapat(); return true; }
      if (ekran === 'durak') { devamEt(); return true; }
      if (ekran === 'oyun') { duraklat(); return true; }
      if (ekran === 'menu') {
        var lobi = $('lobi');
        if (lobi && !lobi.classList.contains('gizli')) { AG.odaKes(); lobi.classList.add('gizli'); return true; }
        var acik = document.querySelector('.m-sayfa:not(.gizli)');
        if (acik && acik.id !== 'm-ana') { menuGit('m-ana'); return true; }
      }
      return false;
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baslat);
  else baslat();
})();
