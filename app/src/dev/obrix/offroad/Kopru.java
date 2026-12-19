package dev.obrix.offroad;

import android.webkit.JavascriptInterface;

import java.util.LinkedHashMap;
import java.util.Map;

/** Arayüz köprüsü: JS tarafı "OR.*" çağırır, Java tarafı "window.__or.olay(...)" ile iter. */
public final class Kopru {
    private final MainActivity act;

    Kopru(MainActivity act) {
        this.act = act;
    }

    // ------------------------------------------------------------------ Java → JS
    void olay(String tur, Object veri) {
        olayJson(tur, Json.yaz(veri));
    }

    void olayJson(String tur, String json) {
        act.jsCalistir("window.__or && window.__or.olay(" + Json.yaz(tur) + "," + json + ");");
    }

    void bilgi(String seviye, String metin) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("seviye", seviye);
        m.put("metin", metin);
        olay("bilgi", m);
    }

    // ------------------------------------------------------------------ JS → Java
    @JavascriptInterface
    public String bilgi() {
        return act.bilgiJson();
    }

    @JavascriptInterface
    public String ayarOku(String k, String v) {
        return act.kasa.ayar(k, v);
    }

    @JavascriptInterface
    public void ayarYaz(String k, String v) {
        act.kasa.ayarYaz(k, v);
    }

    @JavascriptInterface
    public void adAyarla(String ad) {
        act.adAyarla(ad);
    }

    @JavascriptInterface
    public void odaKur(String ilanJson) {
        act.odaKur(ilanJson);
    }

    @JavascriptInterface
    public void odaIlan(String ilanJson) {
        act.odaIlan(ilanJson);
    }

    @JavascriptInterface
    public void odaKes() {
        act.odaKes();
    }

    @JavascriptInterface
    public String odalar() {
        return act.odalarJson();
    }

    @JavascriptInterface
    public void odaTara() {
        act.odaTara();
    }

    @JavascriptInterface
    public void katil(String ip, int port) {
        act.katil(ip, port);
    }

    @JavascriptInterface
    public void gonder(String hedef, String json) {
        act.gonder(hedef, json);
    }

    @JavascriptInterface
    public void guncellemeDenetle() {
        act.guncellemeDenetle(true);
    }

    @JavascriptInterface
    public void guncellemeIndir() {
        act.guncellemeIndir();
    }

    @JavascriptInterface
    public void wifiTarama() {
        act.wifiTarama();
    }

    @JavascriptInterface
    public void wifiBaglan(String mac) {
        act.wifiBaglan(mac);
    }

    @JavascriptInterface
    public void wifiKes() {
        act.wifiKes();
    }

    @JavascriptInterface
    public void titret() {
        act.titret();
    }

    @JavascriptInterface
    public void kopyala(String metin) {
        act.kopyala(metin);
        bilgi("bilgi", "Kopyalandı");
    }
}
