/* ag.js — çok oyunculu oturum mantığı (yıldız topolojisi: oda sahibi + istemciler).
   Taşıma Java'dadır (OR köprüsü): TCP + UDP keşif + Wi‑Fi Direct. */
var AG = (function () {
  'use strict';

  var benimId = '', isim = 'Sürücü', renk = 0, lastik = 'karma';
  var rol = 'yok';                    // 'yok' | 'host' | 'istemci'
  var harita = 'kar', mod = 'serbest', tohum = 1, zaman = 'gunduz';
  var oyuncular = [];                 // [{id, ad, renk}]
  var esler = [];                     // bağlı eş id'leri (host)
  var cb = {};                        // UYG geri çağrıları
  var oyunda = false;
  var katilBekliyor = false;
  var sonDuyuru = 0;
  var kasaIlan = null;

  function kur() {
    if (!window.OR) return false;
    try {
      var b = JSON.parse(OR.bilgi());
      benimId = b.oyunId || 'y';
      isim = b.oyuncuAdi || 'Sürücü';
    } catch (e) { return false; }
    return true;
  }

  function isimAyarla(yeni) {
    isim = yeni || 'Sürücü';
    if (window.OR) OR.adAyarla(isim);
  }

  function renkAyarla(r) { renk = r || 0; }

  function lastikDogrula(l) {
    return l === 'kar' || l === 'camur' || l === 'asfalt' || l === 'karma' ? l : 'karma';
  }
  function lastikAyarla(l) { lastik = lastikDogrula(l); }

  function odaDurumYayin() {
    if (cb.odaDurum) cb.odaDurum({ rol: rol, harita: harita, mod: mod, tohum: tohum, zaman: zaman, oyuncular: oyuncular.slice(), oyunda: oyunda });
  }

  function ilanYenile() {
    if (rol === 'host' && window.OR) {
      try { OR.odaIlan(JSON.stringify({ ad: isim, harita: harita, mod: mod, zaman: zaman, oyuncu: oyuncular.length })); } catch (e) { }
    }
  }

  // ---------------------------------------------------------------- host / katıl
  function odaKur(h, m, t, z) {
    harita = h; mod = m; tohum = (t | 0) || 1; zaman = z || 'gunduz';
    oyuncular = [{ id: benimId, ad: isim, renk: renk, lastik: lastik }];
    esler = [];
    oyunda = false;
    rol = 'host';
    kasaIlan = { ad: isim, harita: harita, mod: mod, zaman: zaman, oyuncu: 1 };
    try { OR.odaKur(JSON.stringify(kasaIlan)); } catch (e) { }
    odaDurumYayin();
  }

  function odaKes() {
    rol = 'yok'; oyunda = false; katilBekliyor = false;
    oyuncular = []; esler = [];
    try { OR.odaKes(); } catch (e) { }
    odaDurumYayin();
  }

  function tara() {
    try { OR.odaTara(); } catch (e) { }
  }

  function katil(ip, port) {
    katilBekliyor = true;
    rol = 'istemci';
    oyuncular = [];
    esler = [];
    odaDurumYayin();
    try { OR.katil(ip, (port | 0) || 0); } catch (e) { }
  }

  function basla() {
    if (rol !== 'host') return null;
    oyunda = true;
    var konfig = { harita: harita, mod: mod, tohum: tohum, zaman: zaman, oyuncular: oyuncular.slice(), rol: 'host', benimId: benimId };
    try { OR.gonder('*', JSON.stringify({ t: 'basla' })); } catch (e) { }
    return konfig;
  }

  // ---------------------------------------------------------------- gönderme
  function gonder(hedef, nesne) {
    try { OR.gonder(hedef, JSON.stringify(nesne)); } catch (e) { }
  }

  function durumGonder(d) {
    if (rol === 'yok' || !oyunda) return;
    var simdi = Date.now();
    if (simdi - sonDuyuru < 55) return;
    sonDuyuru = simdi;
    var m = {
      t: 'd', i: benimId,
      p: [Math.round(d.x * 100) / 100, Math.round(d.y * 100) / 100, Math.round(d.z * 100) / 100],
      q: [Math.round(d.q[0] * 1000) / 1000, Math.round(d.q[1] * 1000) / 1000, Math.round(d.q[2] * 1000) / 1000, Math.round(d.q[3] * 1000) / 1000],
      h: Math.round(d.hizKm), s: Math.round(d.sc * 100) / 100, k: d.kapi | 0, f: d.fren ? 1 : 0, v: d.vites | 0
    };
    gonder('*', m);
  }

  function sohbet(metin) {
    if (rol === 'yok') return;
    gonder('*', { t: 's', i: benimId, m: String(metin).slice(0, 60), ad: isim });
  }

  function korna() {
    if (rol === 'yok' || !oyunda) return;
    gonder('*', { t: 'h', i: benimId });
  }

  function bitisSure(sure) {
    if (rol === 'yok' || !oyunda) return;
    gonder('*', { t: 'b', i: benimId, ms: Math.round(sure) });
  }

  // ---------------------------------------------------------------- gelen olaylar
  function olay(tur, veri) {
    switch (tur) {
      case 'odaDurum':
        if (veri && veri.rol === 'kapali' && rol === 'host') { rol = 'yok'; }
        else if (veri && veri.rol === 'host') { odaDurumYayin(); }
        break;
      case 'esEklendi':
        esEklendi(veri.id, veri.ad);
        break;
      case 'esGitti':
        esGitti(veri.id);
        break;
      case 'mesaj':
        mesaj(veri.id, veri.veri);
        break;
      case 'odalar':
        if (cb.odalar) cb.odalar(veri || []);
        break;
      case 'wifiDurum':
        if (cb.wifiDurum) cb.wifiDurum(veri || '');
        break;
      case 'wifiListe':
        if (cb.wifiListe) cb.wifiListe(veri || []);
        break;
      case 'wifiGrup':
        if (cb.wifiGrup) cb.wifiGrup(veri && veri.ip);
        break;
      case 'bilgi':
        if (cb.bilgi) cb.bilgi(veri && veri.seviye, veri && veri.metin);
        break;
      case 'guncelleme':
        if (cb.guncelleme) cb.guncelleme(veri);
        break;
    }
  }

  function esEklendi(id, ad) {
    if (rol === 'host') {
      if (oyunda) {
        gonder(id, { t: 'ret', m: 'Oyun başladı — sonra tekrar dene' });
        return;
      }
      if (esler.indexOf(id) < 0) esler.push(id);
      if (cb.esEklendi) cb.esEklendi(id, ad);
    } else if (rol === 'istemci') {
      esler = [id];
      gonder(id, { t: 'katil', ad: isim, renk: renk, l: lastik });
    }
  }

  function esGitti(id) {
    var i = esler.indexOf(id);
    if (i >= 0) esler.splice(i, 1);
    if (rol === 'host') {
      var kalan = oyuncular.filter(function (o) { return o.id !== id; });
      if (kalan.length !== oyuncular.length) {
        oyuncular = kalan;
        if (oyunda) {
          gonder('*', { t: 'gitti', i: id });
          gonder('*', { t: 'o', l: oyuncular });
        } else {
          gonder('*', { t: 'o', l: oyuncular });
          ilanYenile();
        }
        odaDurumYayin();
      }
    } else if (rol === 'istemci') {
      if (esler.length === 0) {
        var vardi = oyunda;
        rol = 'yok'; oyunda = false;
        if (cb.hostGitti) cb.hostGitti(vardi);
        odaDurumYayin();
      }
    }
  }

  function mesaj(id, metin) {
    var m;
    try { m = JSON.parse(metin); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;

    switch (m.t) {
      case 'katil': {
        if (rol !== 'host') return;
        var yeni = { id: id, ad: String(m.ad || 'Sürücü').slice(0, 16), renk: (m.renk | 0) % 8, lastik: lastikDogrula(m.l) };
        var varMi = oyuncular.some(function (o) { return o.id === id; });
        if (!varMi) oyuncular.push(yeni);
        gonder(id, { t: 'dunya', harita: harita, mod: mod, tohum: tohum, zaman: zaman, oyuncular: oyuncular, host: benimId });
        gonder('*', { t: 'o', l: oyuncular });
        ilanYenile();
        odaDurumYayin();
        break;
      }
      case 'dunya': {
        if (rol !== 'istemci') return;
        harita = m.harita || 'kar';
        mod = m.mod || 'serbest';
        tohum = m.tohum || 1;
        zaman = m.zaman || 'gunduz';
        oyuncular = m.oyuncular || [];
        katilBekliyor = false;
        if (cb.lobiHazir) cb.lobiHazir();
        odaDurumYayin();
        break;
      }
      case 'o': {
        if (rol === 'istemci' && Array.isArray(m.l)) {
          oyuncular = m.l;
          odaDurumYayin();
        }
        break;
      }
      case 'basla': {
        if (rol === 'istemci') {
          oyunda = true;
          if (cb.basla) cb.basla({ harita: harita, mod: mod, tohum: tohum, zaman: zaman, oyuncular: oyuncular.slice(), rol: 'istemci', benimId: benimId });
        }
        break;
      }
      case 'ret':
        if (rol === 'istemci') {
          katilBekliyor = false;
          if (cb.reddedildi) cb.reddedildi(m.m || 'Odaya girilemedi');
        }
        break;
      case 'd': {
        if (rol === 'host') {
          m.i = id;
          for (var j = 0; j < esler.length; j++) if (esler[j] !== id) gonder(esler[j], m);
        }
        if (cb.mesaj) cb.mesaj(id, m);
        break;
      }
      case 's': case 'h': case 'b': case 'gitti': {
        if (rol === 'host' && m.t !== 'gitti') {
          m.i = id;
          for (var k = 0; k < esler.length; k++) if (esler[k] !== id) gonder(esler[k], m);
        }
        if (cb.mesaj) cb.mesaj(id, m);
        break;
      }
    }
  }

  function oyundanCikis() {
    oyunda = false;
  }

  return {
    kur: kur, isimAyarla: isimAyarla, renkAyarla: renkAyarla, lastikAyarla: lastikAyarla,
    odaKur: odaKur, odaKes: odaKes, tara: tara, katil: katil, basla: basla,
    gonder: gonder, durumGonder: durumGonder, sohbet: sohbet, korna: korna, bitisSure: bitisSure,
    olay: olay, oyundanCikis: oyundanCikis,
    cb: cb,
    durum: function () {
      return { rol: rol, harita: harita, mod: mod, tohum: tohum, zaman: zaman, oyuncular: oyuncular.slice(), benimId: benimId, oyunda: oyunda, esler: esler.slice(), bagli: rol === 'istemci' && !katilBekliyor && oyuncular.length > 0 };
    },
    benimId: function () { return benimId; },
    isim: function () { return isim; }
  };
})();
