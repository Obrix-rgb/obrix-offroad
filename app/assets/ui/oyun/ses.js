/* ses.js — WebAudio ile sentezlenen motor / teker / rüzgar / korna / çarpma sesleri.
   Dosya örnek gerekmez; her şey osilatör ve gürültüden üretilir. */
var SES = (function () {
  'use strict';
  var ctx = null, ana = null;
  var acik = false, seviye = 0.8;
  var tampon = null;
  var m = {};                 // motor düğümleri
  var durum = { eskiVites: 1, kes: 0 };

  function gurultuTamponu() {
    if (tampon) return tampon;
    var uz = ctx.sampleRate * 2;
    var b = ctx.createBuffer(1, uz, ctx.sampleRate);
    var d = b.getChannelData(0);
    var s = 22222;
    for (var i = 0; i < uz; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      d[i] = (s / 4294967296) * 2 - 1;
    }
    tampon = b;
    return b;
  }

  function gurultu(halka) {
    var k = ctx.createBufferSource();
    k.buffer = gurultuTamponu();
    k.loop = true;
    k.start();
    return k;
  }

  function kazanc(deger) {
    var g = ctx.createGain();
    g.gain.value = deger || 0;
    return g;
  }

  function filtre(tur, frekans, q) {
    var f = ctx.createBiquadFilter();
    f.type = tur;
    f.frequency.value = frekans;
    if (q !== undefined) f.Q.value = q;
    return f;
  }

  function baslat() {
    if (ctx) {
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { } }
      return;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    ana = kazanc(seviye);
    ana.connect(ctx.destination);

    // ---------- motor
    m.osc1 = ctx.createOscillator(); m.osc1.type = 'sawtooth';
    m.osc2 = ctx.createOscillator(); m.osc2.type = 'sawtooth'; m.osc2.detune.value = 9;
    m.osc3 = ctx.createOscillator(); m.osc3.type = 'square';
    m.g1 = kazanc(0.5); m.g2 = kazanc(0.32); m.g3 = kazanc(0.28);
    m.osc1.connect(m.g1); m.osc2.connect(m.g2); m.osc3.connect(m.g3);
    // egzoz hırıltısı
    m.hirilti = gurultu();
    m.hiriltiF = filtre('bandpass', 220, 0.7);
    m.hiriltiG = kazanc(0);
    m.hirilti.connect(m.hiriltiF); m.hiriltiF.connect(m.hiriltiG);
    m.filtre = filtre('lowpass', 500, 1.1);
    m.motorG = kazanc(0);
    m.g1.connect(m.filtre); m.g2.connect(m.filtre); m.g3.connect(m.filtre);
    m.hiriltiG.connect(m.filtre);
    m.filtre.connect(m.motorG); m.motorG.connect(ana);
    m.osc1.start(); m.osc2.start(); m.osc3.start();

    // ---------- yol / teker gürültüsü
    m.yolK = gurultu();
    m.yolF = filtre('bandpass', 500, 0.6);
    m.yolG = kazanc(0);
    m.yolK.connect(m.yolF); m.yolF.connect(m.yolG); m.yolG.connect(ana);
    // kar çıtırtısı (yüksek frekans)
    m.karK = gurultu();
    m.karF = filtre('highpass', 1900, 0.4);
    m.karG = kazanc(0);
    m.karK.connect(m.karF); m.karF.connect(m.karG); m.karG.connect(ana);
    // çamur şapırtısı (alçak)
    m.camurK = gurultu();
    m.camurF = filtre('lowpass', 420, 0.8);
    m.camurG = kazanc(0);
    m.camurK.connect(m.camurF); m.camurF.connect(m.camurG); m.camurG.connect(ana);

    // ---------- rüzgar
    m.ruzgarK = gurultu();
    m.ruzgarF = filtre('bandpass', 650, 0.5);
    m.ruzgarG = kazanc(0);
    m.ruzgarK.connect(m.ruzgarF); m.ruzgarF.connect(m.ruzgarG); m.ruzgarG.connect(ana);

    // ---------- korna
    m.korna1 = ctx.createOscillator(); m.korna1.type = 'square'; m.korna1.frequency.value = 415;
    m.korna2 = ctx.createOscillator(); m.korna2.type = 'sawtooth'; m.korna2.frequency.value = 498;
    m.kornaF = filtre('lowpass', 2200, 0.8);
    m.kornaG = kazanc(0);
    m.korna1.connect(m.kornaF); m.korna2.connect(m.kornaF); m.kornaF.connect(m.kornaG); m.kornaG.connect(ana);
    m.korna1.start(); m.korna2.start();

    // ---------- vinç
    m.vinc = ctx.createOscillator(); m.vinc.type = 'sawtooth'; m.vinc.frequency.value = 85;
    m.vincF = filtre('lowpass', 700, 1.5);
    m.vincG = kazanc(0);
    m.vinc.connect(m.vincF); m.vincF.connect(m.vincG); m.vincG.connect(ana);
    m.vinc.start();

    acik = true;
  }

  function ayarla(dugum, deger, hiz) {
    try {
      if (dugum && dugum.gain) dugum.gain.setTargetAtTime(deger, ctx.currentTime, hiz || 0.05);
      else if (dugum && dugum.frequency) dugum.frequency.setTargetAtTime(deger, ctx.currentTime, hiz || 0.05);
    } catch (e) { }
  }

  /** Her karede çağrılır. durum: null (sessiz) ya da {devir, gaz, hizKm, yuzey, kayma, vites, dt} */
  function guncelle(d) {
    if (!ctx || !acik) return;
    if (!d) {
      ayarla(m.motorG, 0, 0.08); ayarla(m.yolG, 0, 0.1); ayarla(m.karG, 0, 0.1);
      ayarla(m.camurG, 0, 0.1); ayarla(m.ruzgarG, 0, 0.1); ayarla(m.hiriltiG, 0, 0.1);
      return;
    }
    var dt = d.dt || 0.016;
    if (d.vites !== durum.eskiVites) { durum.kes = 0.16; durum.eskiVites = d.vites; }
    durum.kes = Math.max(0, durum.kes - dt);

    var devir = Math.max(800, Math.min(6600, d.devir || 850));
    var gaz = d.gaz || 0;
    var hiz = Math.max(0, d.hizKm || 0);
    var f = devir / 60 * 4;                 // 4 silindir hissi (×2 harmonik)
    var zaman = ctx.currentTime;
    try {
      m.osc1.frequency.setTargetAtTime(f, zaman, 0.03);
      m.osc2.frequency.setTargetAtTime(f * 1.011, zaman, 0.03);
      m.osc3.frequency.setTargetAtTime(f * 0.5, zaman, 0.03);
      m.filtre.frequency.setTargetAtTime(300 + devir * 0.16 + gaz * 800, zaman, 0.05);
      m.hiriltiF.frequency.setTargetAtTime(Math.max(90, f * 2.6), zaman, 0.05);
    } catch (e) { }

    var motorHedef = (0.085 + 0.15 * gaz + 0.05 * (devir / 6500)) * (durum.kes > 0 ? 0.45 : 1);
    ayarla(m.motorG, motorHedef, 0.04);
    ayarla(m.hiriltiG, 0.06 + 0.16 * gaz, 0.05);
    ayarla(m.g2, 0.32 + 0.1 * gaz, 0.05);
    ayarla(m.g3, 0.28 + 0.2 * gaz, 0.05);

    var yz = d.yuzey === undefined ? 0 : d.yuzey;   // 0 asfalt,1 kar,2 camur,3 su,4 toprak,5 cimen,6 kaldirim,7 kar_yol
    var hf = Math.min(1, hiz / 120);
    var karMi = (yz === 1 || yz === 7);
    var camurMu = (yz === 2 || yz === 3 || yz === 4);
    ayarla(m.yolF, 360 + hiz * 13, 0.06);
    ayarla(m.yolG, hf * 0.16 * (karMi ? 0.7 : (camurMu ? 1.0 : 1.0)), 0.08);
    ayarla(m.karG, karMi ? Math.min(0.10, hiz / 80 * 0.10 + (d.kayma || 0) * 0.08) : 0, 0.08);
    ayarla(m.camurG, camurMu ? Math.min(0.14, hiz / 90 * 0.10 + (d.kayma || 0) * 0.14) : 0, 0.08);
    ayarla(m.ruzgarF, 520 + hiz * 6, 0.1);
    ayarla(m.ruzgarG, hf * hf * 0.15, 0.1);
    try { m.vinc.frequency.setTargetAtTime(d.vinc ? 95 + (d.vincHiz || 0) * 30 : 85, zaman, 0.08); } catch (e) { }
  }

  function korna(acikMi) {
    if (!ctx || !acik) return;
    ayarla(m.kornaG, acikMi ? 0.14 : 0, 0.02);
  }

  function vinc(acikMi) {
    if (!ctx || !acik) return;
    ayarla(m.vincG, acikMi ? 0.05 : 0, 0.05);
  }

  function carpma(siddet) {
    if (!ctx || !acik) return;
    try {
      var s = Math.min(1, (siddet || 0.3));
      var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 52;
      var og = kazanc(0);
      o.connect(og); og.connect(ana);
      var z = ctx.currentTime;
      og.gain.setValueAtTime(0.22 * s, z);
      og.gain.exponentialRampToValueAtTime(0.001, z + 0.28);
      o.start(z); o.stop(z + 0.3);
      var n = ctx.createBufferSource(); n.buffer = gurultuTamponu();
      var nf = filtre('lowpass', 900, 0.7), ng = kazanc(0);
      n.connect(nf); nf.connect(ng); ng.connect(ana);
      ng.gain.setValueAtTime(0.24 * s, z);
      ng.gain.exponentialRampToValueAtTime(0.001, z + 0.22);
      n.start(z); n.stop(z + 0.25);
    } catch (e) { }
  }

  function tik() {
    if (!ctx || !acik) return;
    try {
      var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 1800;
      var g = kazanc(0);
      o.connect(g); g.connect(ana);
      var z = ctx.currentTime;
      g.gain.setValueAtTime(0.07, z);
      g.gain.exponentialRampToValueAtTime(0.001, z + 0.06);
      o.start(z); o.stop(z + 0.08);
    } catch (e) { }
  }

  function seviyeAyarla(v) {
    seviye = Math.max(0, Math.min(1, v));
    if (ana) { try { ana.gain.setTargetAtTime(seviye, ctx.currentTime, 0.05); } catch (e) { } }
  }

  function durdur() {
    if (!ctx) return;
    try { ctx.close(); } catch (e) { }
    ctx = null; acik = false;
  }

  return {
    baslat: baslat, guncelle: guncelle, korna: korna, vinc: vinc,
    carpma: carpma, tik: tik, seviyeAyarla: seviyeAyarla, durdur: durdur
  };
})();
