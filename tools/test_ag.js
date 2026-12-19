#!/usr/bin/env node
/* ag.js testi: iki sanal cihaz (host + istemci) sahte bir OR köprüsüyle bağlanır. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const kod = fs.readFileSync(path.join(__dirname, '../app/assets/ui/oyun/ag.js'), 'utf8');

let gecen = 0, kalan = 0;
function ok(ad, kosul, ek) {
  if (kosul) { gecen++; console.log('  ✓ ' + ad + (ek ? ' — ' + ek : '')); }
  else { kalan++; console.log('  ✗ ' + ad + (ek ? ' — ' + ek : '')); }
}

function cihaz(id, ad) {
  const giden = [];
  const sb = { console, JSON, Date, Math, window: null };
  sb.OR = {
    bilgi: () => JSON.stringify({ oyunId: id, oyuncuAdi: ad, surum: '1.0.0', kod: 10000 }),
    adAyarla: (y) => { },
    odaKur: (j) => giden.push({ hedef: 'JAVA_ODA_KUR', json: j }),
    odaKes: () => giden.push({ hedef: 'JAVA_ODA_KES' }),
    odaIlan: (j) => giden.push({ hedef: 'JAVA_ODA_ILAN', json: j }),
    odaTara: () => giden.push({ hedef: 'JAVA_ODA_TARA' }),
    katil: (ip, port) => giden.push({ hedef: 'JAVA_KATIL', ip, port }),
    gonder: (hedef, json) => { giden.push({ hedef, json }); }
  };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(kod, sb);
  return {
    id, ad, sb, AG: sb.AG, giden,
    olay(tur, veri) { sb.AG.olay(tur, veri); },
    al() { return giden.splice(0, giden.length); }
  };
}

const host = cihaz('hostid0000000001', 'Ali');
const ist = cihaz('istemci000000001', 'Veli');

host.AG.cb.odaDurum = (d) => { host.sonOda = d; };
host.AG.cb.esEklendi = (id) => { host.sonEs = id; };
ist.AG.cb.odaDurum = (d) => { ist.sonOda = d; };
ist.AG.cb.lobiHazir = () => { ist.lobiHazir = true; };

console.log('== Oda kurma');
host.AG.odaKur('kar', 'yaris', 4242);
let h = host.al();
ok('odaKur Java köprüsünü çağırdı', h.some(x => x.hedef === 'JAVA_ODA_KUR'));
ok('ilan JSON harita içeriyor', /"harita":"kar"/.test(h.find(x => x.hedef === 'JAVA_ODA_KUR').json));
ok('odaDurum host yayınlandı', host.sonOda && host.sonOda.rol === 'host' && host.sonOda.harita === 'kar');
ok('rol host', host.AG.durum().rol === 'host');

console.log('== Katılma');
host.olay('esEklendi', { id: ist.id, ad: 'Veli' });
h = host.al();
ok('host esi kaydetti', host.AG.durum().esler.includes(ist.id));
ist.AG.katil('192.168.1.5', 41988);
ist.al();
ist.olay('esEklendi', { id: host.id, ad: 'Ali' });
let i = ist.al();
ok('istemci katil mesajı gönderdi', i.length === 1 && JSON.parse(i[0].json).t === 'katil', i.map(x => x.json).join(' | '));
host.olay('mesaj', { id: ist.id, veri: i[0].json });
h = host.al();
ok('host iki oyuncu listeliyor', host.AG.durum().oyuncular.length === 2, JSON.stringify(host.AG.durum().oyuncular.map(o => o.ad)));
const dunya = h.find(x => x.hedef === ist.id && JSON.parse(x.json).t === 'dunya');
ok('host istemciye dunya gönderdi', !!dunya, dunya ? dunya.json.slice(0, 70) : 'yok');
ok('dunya tohum/harita taşıyor', dunya && JSON.parse(dunya.json).tohum === 4242 && JSON.parse(dunya.json).harita === 'kar');
ok('host listeyi herkese yayınladı', h.some(x => x.hedef === 'JAVA_ODA_ILAN'));
ist.olay('mesaj', { id: host.id, veri: dunya.json });
ok('istemci lobiye hazır', ist.lobiHazir === true);
ok('istemci oyuncuları biliyor', ist.AG.durum().oyuncular.length === 2 && ist.AG.durum().harita === 'kar');
ok('istemci bağlı', ist.AG.durum().bagli === true);

console.log('== Başlatma');
ist.AG.cb.basla = (k) => { ist.konfig = k; };
const konfig = host.AG.basla();
h = host.al();
ok('host konfig döndü', konfig && konfig.rol === 'host' && konfig.oyuncular.length === 2 && konfig.tohum === 4242);
const basla = h.find(x => x.hedef === '*' && JSON.parse(x.json).t === 'basla');
ok('basla herkese gitti', !!basla);
ist.olay('mesaj', { id: host.id, veri: basla.json });
ok('istemci oyunu başlattı', ist.konfig && ist.konfig.rol === 'istemci' && ist.konfig.harita === 'kar');

console.log('== Durum aktarımı');
let durumVeri = null;
host.AG.cb.mesaj = (id, m) => { durumVeri = { id, m }; };
ist.AG.durumGonder({ x: 1.5, y: 2.25, z: -3.5, q: [0, 0, 0, 1], hizKm: 42, sc: 0.1, kapi: 2, fren: 1, vites: 3 });
i = ist.al();
ok('istemci durum yolladı', i.length === 1 && JSON.parse(i[0].json).t === 'd');
host.olay('mesaj', { id: ist.id, veri: i[0].json });
h = host.al();
ok('host durumu işledi', durumVeri && durumVeri.m.t === 'd' && durumVeri.m.p[0] === 1.5 && durumVeri.m.h === 42);
ok('host durumu diğerlerine dağıtır (gönderen hariç)', !h.some(x => x.hedef === ist.id));

console.log('== Sohbet / korna');
host.AG.cb.mesaj = () => { };
host.AG.sohbet('selam');
h = host.al();
ok('sohbet mesajı', h.some(x => x.hedef === '*' && JSON.parse(x.json).t === 's' && JSON.parse(x.json).m === 'selam'));
host.AG.korna();
h = host.al();
ok('korna mesajı', h.some(x => JSON.parse(x.json).t === 'h'));

console.log('== Ayrılma');
ist.olay('odaDurum', { rol: 'kapali' });
host.olay('esGitti', { id: ist.id });
h = host.al();
ok('host oyuncuyu düşürdü', host.AG.durum().oyuncular.length === 1, host.AG.durum().oyuncular.map(o => o.ad).join(','));
ok('gitti mesajı yayınlandı', h.some(x => x.hedef === '*' && JSON.parse(x.json).t === 'gitti'));
ist.AG.cb.hostGitti = (oyundaydi) => { ist.hostGitti = oyundaydi; };
ist.olay('esGitti', { id: host.id });
ok('istemci odanın kapandığını anladı', ist.hostGitti === true && ist.AG.durum().rol === 'yok');

console.log('== Ret / oyun sırasında katılım');
host.AG.odaKur('sehir', 'serbest', 7);
host.al();
host.AG.basla();
host.al();
host.olay('esEklendi', { id: 'yeni000000000003', ad: 'Can' });
h = host.al();
ok('oyun sırasında katılım reddedildi', h.some(x => x.hedef === 'yeni000000000003' && JSON.parse(x.json).t === 'ret'));

console.log('== Zaman / lastik aktarımı');
{
  const h3 = cihaz('hostid0000000009', 'Ali');
  h3.AG.lastikAyarla('kar');
  h3.AG.odaKur('kar', 'serbest', 11, 'gece');
  let g3 = h3.al();
  ok('oda ilanı zaman taşıyor', /"zaman":"gece"/.test(g3.find(x => x.hedef === 'JAVA_ODA_KUR').json));
  const i3 = cihaz('istemci000000009', 'Veli');
  i3.AG.lastikAyarla('camur');
  i3.AG.katil('1.2.3.4', 41988);
  i3.olay('esEklendi', { id: h3.id, ad: 'Ali' });
  const katil = i3.al().find(x => x.json && JSON.parse(x.json).t === 'katil');
  ok('katil mesajı lastiği taşıyor', JSON.parse(katil.json).l === 'camur');
  h3.olay('esEklendi', { id: i3.id, ad: 'Veli' });
  h3.olay('mesaj', { id: i3.id, veri: katil.json });
  const hg = h3.al().find(x => x.hedef === i3.id && x.json && JSON.parse(x.json).t === 'dunya');
  const dj = JSON.parse(hg.json);
  ok('dunya zamanı taşıyor', dj.zaman === 'gece');
  ok('oyuncu listesinde lastik var', dj.oyuncular.find(o => o.id === i3.id).lastik === 'camur' && dj.oyuncular[0].lastik === 'kar');
  const k3 = h3.AG.basla();
  ok('basla konfigü zaman taşıyor', k3.zaman === 'gece');
  ok('dunya listesi istemcide zamanı günceller', (i3.olay('mesaj', { id: h3.id, veri: hg.json }), i3.AG.durum().zaman === 'gece'));
}

console.log('\n' + gecen + ' geçti, ' + kalan + ' kaldı');
process.exit(kalan ? 1 : 0);
