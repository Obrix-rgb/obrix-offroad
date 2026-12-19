package dev.obrix.offroad;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity implements WifiDirect.Geri, Ag.Dinleyici {
    private static final int IZIN_WIFI = 42;

    private WebView web;
    private Kopru kopru;
    Kasa kasa;
    private Ag ag;
    private WifiDirect wifi;
    private final Handler ana = new Handler(Looper.getMainLooper());
    private final ExecutorService arka = Executors.newSingleThreadExecutor();
    private Map<String, Object> guncelleme;
    private String surumAdi = "1.0.0";
    private int surumKodu = 1;
    private boolean wifiIzinBekliyor;
    private volatile String oyuncuAdi = "Sürücü";
    private volatile Map<String, Object> odaIlani;
    private final Map<String, Map<String, Object>> odalar = new LinkedHashMap<>();
    private long sonOdaBildirim;
    private long sonGuncellemeDenetimi;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(0xFF0B1220);
        getWindow().setNavigationBarColor(0xFF0B1220);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        tamEkran();

        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            surumAdi = pi.versionName;
            surumKodu = pi.versionCode;
        } catch (Exception ignored) {
        }

        kasa = new Kasa(this);
        oyuncuAdi = kasa.ayar("ad", "Sürücü");
        ag = new Ag(kasa.oyunId(), this);
        ag.baslat();
        wifi = new WifiDirect(this, this);
        kopru = new Kopru(this);

        web = new WebView(this);
        web.setBackgroundColor(0xFF0B1220);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setTextZoom(100);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.addJavascriptInterface(kopru, "OR");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r == null ? null : r.getUrl();
                if (u != null && ("https".equals(u.getScheme()) || "http".equals(u.getScheme()))) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, u));
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                return false;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                return true;
            }
        });

        FrameLayout kok = new FrameLayout(this);
        kok.setBackgroundColor(0xFF0B1220);
        kok.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(kok);

        String html;
        try {
            html = varlikOku("oyun.html");
        } catch (Exception e) {
            html = hataHtml(e.getMessage());
        }
        web.loadDataWithBaseURL("https://offroad.local/", html, "text/html", "utf-8", null);

        Map<String, Object> kayitli = Guncelleme.kayitli(this, surumKodu);
        if (kayitli != null) {
            guncelleme = kayitli;
            guncellemeGoster(kayitli);
        }
        guncellemeDenetle(false);
    }

    private void tamEkran() {
        try {
            View d = getWindow().getDecorView();
            d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onWindowFocusChanged(boolean odak) {
        super.onWindowFocusChanged(odak);
        if (odak) tamEkran();
    }

    private String varlikOku(String ad) throws Exception {
        try (InputStream in = getAssets().open(ad)) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] b = new byte[65536];
            int r;
            while ((r = in.read(b)) > 0) bo.write(b, 0, r);
            return new String(bo.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private String hataHtml(String mesaj) {
        String g = mesaj == null ? "" : mesaj.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
        return "<!doctype html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'></head>"
                + "<body style='background:#0B1220;color:#cbd5e1;font-family:sans-serif;padding:32px;line-height:1.6'>"
                + "<h2 style='color:#f87171'>Offroad açılamadı</h2>"
                + "<p>Arayüz verisi okunamadı. Uygulama yeniden paketlenmiş ya da bozulmuş olabilir.</p>"
                + "<p style='opacity:.55;font-size:13px'>" + g + "</p></body></html>";
    }

    // ------------------------------------------------------------------ köprü yardımcıları
    void jsCalistir(final String js) {
        ana.post(new Runnable() {
            @Override
            public void run() {
                if (web == null) return;
                try {
                    web.evaluateJavascript(js, null);
                } catch (Exception ignored) {
                }
            }
        });
    }

    String bilgiJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("surum", surumAdi);
        m.put("kod", (long) surumKodu);
        m.put("oyuncuAdi", oyuncuAdi);
        m.put("oyunId", kasa.oyunId());
        m.put("port", (long) ag.port());
        m.put("dinliyor", ag.dinliyor());
        // Kayıtlı (imzası doğrulanmış) güncelleme: arayüz açılışta kaplamayı bununla açar.
        Map<String, Object> g = Guncelleme.kayitli(this, surumKodu);
        m.put("guncelleme", g == null ? "" : Json.yaz(g));
        return Json.yaz(m);
    }

    void adAyarla(String ad) {
        String t = ad == null ? "" : ad.trim();
        if (t.length() > 16) t = t.substring(0, 16);
        if (t.isEmpty()) t = "Sürücü";
        oyuncuAdi = t;
        kasa.ayarYaz("ad", t);
    }

    // ------------------------------------------------------------------ oda / ağ
    void odaKur(String ilanJson) {
        Map<String, Object> ilan = Json.nesneOku(ilanJson);
        if (ilan == null) ilan = new LinkedHashMap<>();
        int p = Ag.bosPort(Ag.ILK_PORT, Ag.PORT_ADEDI);
        if (p == 0 || !ag.dinleBaslat(p)) {
            if (kopru != null) kopru.bilgi("hata", "Oda açılamadı — port kullanılamıyor");
            return;
        }
        odaIlani = ilan;
        if (kopru != null) {
            kopru.olay("odaDurum", Json.nesne("rol", "host", "port", (long) p));
        }
    }

    void odaIlan(String ilanJson) {
        Map<String, Object> ilan = Json.nesneOku(ilanJson);
        if (ilan != null) odaIlani = ilan;
    }

    void odaKes() {
        odaIlani = null;
        ag.dinleDurdur();
        if (kopru != null) kopru.olay("odaDurum", Json.nesne("rol", "kapali"));
    }

    void odaTara() {
        synchronized (odalar) {
            odalar.clear();
        }
        odaBildir(true);
    }

    private void odaBildir(boolean zorla) {
        long simdi = System.currentTimeMillis();
        if (!zorla && simdi - sonOdaBildirim < 250) return;
        sonOdaBildirim = simdi;
        if (kopru != null) kopru.olayJson("odalar", odalarJson());
    }

    String odalarJson() {
        long simdi = System.currentTimeMillis();
        List<Object> l = new ArrayList<>();
        synchronized (odalar) {
            for (Map<String, Object> o : odalar.values()) {
                long son = Json.sayi(o.get("son"), 0);
                if (simdi - son <= 9000 && Json.sayi(o.get("kod"), 0) == surumKodu) {
                    l.add(o);
                }
            }
        }
        return Json.yaz(l);
    }

    void katil(String ip, int port) {
        if (ip == null || ip.isEmpty()) return;
        if (port > 0) ag.baglan(ip, port);
        else ag.baglanAra(ip);
    }

    void gonder(String hedef, String json) {
        Map<String, Object> m = Json.nesneOku(json);
        if (m != null) ag.gonder(hedef, m);
    }

    // ------------------------------------------------------------------ Ag.Dinleyici
    @Override
    public Map<String, Object> merhaba() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("t", "merhaba");
        m.put("n", kasa.oyunId());
        m.put("ad", oyuncuAdi);
        m.put("port", (long) ag.port());
        m.put("kod", (long) surumKodu);
        return m;
    }

    @Override
    public boolean merhabaKabul(Map<String, Object> m) {
        long k = Json.sayi(m.get("kod"), 0);
        if (k != surumKodu) {
            if (kopru != null) kopru.bilgi("uyari", "Sürüm uyuşmuyor — iki cihaz da güncel olmalı (karşı: " + k + ", sen: " + surumKodu + ")");
            return false;
        }
        return true;
    }

    @Override
    public void mesaj(Ag.Es es, Map<String, Object> m) {
        if ("canli".equals(m.get("t"))) return;
        if (kopru != null) kopru.olay("mesaj", Json.nesne("id", es.nodeId, "veri", Json.yaz(m)));
    }

    @Override
    public void esEklendi(Ag.Es es) {
        if (kopru != null) kopru.olay("esEklendi", Json.nesne("id", es.nodeId, "ad", es.ad));
    }

    @Override
    public void esGitti(Ag.Es es) {
        if (kopru != null) kopru.olay("esGitti", Json.nesne("id", es.nodeId));
    }

    @Override
    public void bilgi(String s) {
        if (kopru != null) kopru.bilgi("bilgi", s);
    }

    @Override
    public Map<String, Object> ilan() {
        Map<String, Object> o = odaIlani;
        if (o == null || !ag.dinliyor()) return null;
        Map<String, Object> m = new LinkedHashMap<>(o);
        m.put("t", "ilan");
        m.put("n", kasa.oyunId());
        m.put("p", (long) ag.port());
        m.put("kod", (long) surumKodu);
        return m;
    }

    @Override
    public void ilanGeldi(String ip, Map<String, Object> m) {
        String id = Json.al(m, "n", "");
        if (id.isEmpty()) return;
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("id", id);
        o.put("ip", ip);
        o.put("ad", Json.al(m, "ad", "Oda"));
        o.put("port", Json.sayi(m.get("p"), 0));
        o.put("harita", Json.al(m, "harita", "kar"));
        o.put("mod", Json.al(m, "mod", "serbest"));
        o.put("zaman", Json.al(m, "zaman", "gunduz"));
        o.put("oyuncu", Json.sayi(m.get("o"), 1));
        o.put("kod", Json.sayi(m.get("kod"), 0));
        o.put("son", System.currentTimeMillis());
        synchronized (odalar) {
            odalar.put(id, o);
        }
        odaBildir(false);
    }

    // ------------------------------------------------------------------ güncelleme
    void guncellemeDenetle(final boolean kullanici) {
        long simdi = System.currentTimeMillis();
        if (!kullanici && simdi - sonGuncellemeDenetimi < 15000) return;
        sonGuncellemeDenetimi = simdi;
        arka.execute(new Runnable() {
            @Override
            public void run() {
                final Map<String, Object> g = Guncelleme.kontrol(MainActivity.this, surumKodu);
                ana.post(new Runnable() {
                    @Override
                    public void run() {
                        if (g != null) {
                            guncelleme = g;
                            guncellemeGoster(g);
                        } else if (kullanici && kopru != null) {
                            kopru.bilgi("bilgi", "Güncelleme yok — en son sürümdesin");
                        }
                    }
                });
            }
        });
    }

    private void guncellemeGoster(Map<String, Object> g) {
        if (kopru != null) kopru.olay("guncelleme", g);
    }

    /** "İndir": APK adresini tarayıcıda açar; kullanıcı indirip kendisi kurar. */
    void guncellemeIndir() {
        Map<String, Object> g = guncelleme;
        if (g == null) {
            if (kopru != null) kopru.bilgi("uyari", "Güncelleme bilgisi yok — denetleniyor");
            guncellemeDenetle(true);
            return;
        }
        String hata = Guncelleme.tarayicidaAc(this, g);
        if (hata != null && kopru != null) kopru.bilgi("hata", hata);
    }

    @Override
    protected void onResume() {
        super.onResume();
        tamEkran();
        guncellemeDenetle(false);
    }

    // ------------------------------------------------------------------ Wi-Fi Direct
    boolean wifiIzinVar() {
        if (Build.VERSION.SDK_INT >= 33) {
            return checkSelfPermission(Manifest.permission.NEARBY_WIFI_DEVICES) == PackageManager.PERMISSION_GRANTED;
        }
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private String[] wifiIzinleri() {
        if (Build.VERSION.SDK_INT >= 33) return new String[]{Manifest.permission.NEARBY_WIFI_DEVICES};
        return new String[]{Manifest.permission.ACCESS_FINE_LOCATION};
    }

    void wifiTarama() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (wifi == null) return;
                if (!wifiIzinVar()) {
                    wifiIzinBekliyor = true;
                    requestPermissions(wifiIzinleri(), IZIN_WIFI);
                    return;
                }
                wifi.tara();
            }
        });
    }

    void wifiBaglan(final String mac) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (wifi == null) return;
                if (!wifiIzinVar()) {
                    wifiIzinBekliyor = true;
                    requestPermissions(wifiIzinleri(), IZIN_WIFI);
                    return;
                }
                wifi.baglan(mac);
            }
        });
    }

    void wifiKes() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (wifi != null) wifi.kes();
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int kod, String[] izinler, int[] sonuclar) {
        super.onRequestPermissionsResult(kod, izinler, sonuclar);
        if (kod == IZIN_WIFI) {
            boolean verildi = sonuclar.length > 0 && sonuclar[0] == PackageManager.PERMISSION_GRANTED;
            if (verildi && wifiIzinBekliyor && wifi != null) wifi.tara();
            else if (!verildi && kopru != null) kopru.bilgi("uyari", "Wi‑Fi Direct için izin gerekli (Yakındaki cihazlar / Konum)");
            wifiIzinBekliyor = false;
        }
    }

    @Override
    public void durum(String metin) {
        if (kopru != null) kopru.olay("wifiDurum", metin);
    }

    @Override
    public void liste(String json) {
        if (kopru != null) kopru.olayJson("wifiListe", json);
    }

    @Override
    public void grupAdresi(String ip) {
        if (kopru != null) kopru.olay("wifiGrup", Json.nesne("ip", ip));
    }

    // ------------------------------------------------------------------ küçük yardımcılar
    void titret() {
        try {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= 26) {
                v.vibrate(VibrationEffect.createOneShot(22, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                v.vibrate(22);
            }
        } catch (Exception ignored) {
        }
    }

    void kopyala(String metin) {
        try {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Offroad", metin));
        } catch (Exception ignored) {
        }
    }

    private void kapat() {
        super.onBackPressed();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (web == null) {
            kapat();
            return;
        }
        // JS "true" derse geri tuşu arayüzde işlendi (menü/durak/kaplama); değilse uygulamadan çık.
        web.evaluateJavascript(
                "(window.__or && window.__or.geri) ? String(window.__or.geri()) : 'false'",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String v) {
                        if (v == null || !v.contains("true")) {
                            kapat();
                        }
                    }
                });
    }

    @Override
    protected void onDestroy() {
        try {
            if (ag != null) ag.durdur();
        } catch (Exception ignored) {
        }
        try {
            if (wifi != null) wifi.bitti();
        } catch (Exception ignored) {
        }
        arka.shutdownNow();
        super.onDestroy();
    }
}
