package dev.obrix.offroad;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.PublicKey;
import java.util.Map;

/**
 * Güncelleme: GitHub'daki imzalı update.json denetlenir (gömülü ECDSA açık anahtar).
 * Yeni sürüm varsa oyun kilitlenir (kaplama kapanmaz). "İndir" düğmesi APK adresini
 * TARAYICIDA açar; APK'yı kullanıcı kendisi indirir ve kurar (uygulama içi kurulum yok).
 */
public final class Guncelleme {
    public static final String ACIK_ANAHTAR_B64 =
            "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE/6eVpzrME8vGYcANH6oQ/an9y6hM+tYJX0eTuh0nJsQx"
                    + "6tzd8oamIhhVhM4nSBaUIE9BJO9aAd91Y9B/+tk35Q==";

    public static final String KAYNAKLAR[] = {
            "https://raw.githubusercontent.com/Obrix-rgb/obrix-offroad/main/update.json",
            "https://github.com/Obrix-rgb/obrix-offroad/releases/latest/download/update.json",
            "https://cdn.jsdelivr.net/gh/Obrix-rgb/obrix-offroad@main/update.json"
    };

    private Guncelleme() {
    }

    // ---------------------------------------------------------------- imza
    public static String imzaMetni(Map<String, Object> m) {
        String notlar = Json.al(m, "notlar", "");
        return "OFFROAD-UPDATE-V1\n"
                + Json.sayi(m.get("kod"), 0) + "\n"
                + Json.al(m, "ad", "") + "\n"
                + Json.al(m, "url", "") + "\n"
                + Json.al(m, "sha256", "") + "\n"
                + (Json.alBool(m, "zorunlu", true) ? "true" : "false") + "\n"
                + Json.al(m, "yayin", "") + "\n"
                + Kripto.sha256Hex(notlar);
    }

    public static boolean dogrula(Map<String, Object> m) {
        try {
            if (m == null || Json.sayi(m.get("kod"), 0) <= 0) return false;
            String url = Json.al(m, "url", "");
            if (!url.startsWith("https://github.com/")) return false;
            PublicKey k = Kripto.acikAnahtar(ACIK_ANAHTAR_B64);
            if (k == null) return false;
            return Kripto.dogrula(k, imzaMetni(m), Json.al(m, "imza", ""));
        } catch (Exception e) {
            return false;
        }
    }

    /** Ağdan denetler (arka plan iş parçacığı). Yeni sürüm yoksa null. */
    public static Map<String, Object> kontrol(Context c, int mevcutKod) {
        for (String u : KAYNAKLAR) {
            try {
                String s = httpGet(u);
                if (s == null) continue;
                Map<String, Object> m = Json.nesneOku(s);
                if (!dogrula(m)) continue;
                if (Json.sayi(m.get("kod"), 0) > mevcutKod) {
                    new Kasa(c).guncellemeYaz(Json.yaz(m));
                    return m;
                }
                new Kasa(c).guncellemeYaz("");
                return null;
            } catch (Exception ignored) {
            }
        }
        return null;
    }

    /** Kayıtlı (son bilinen) güncelleme — çevrimdışıyken de kaplamayı açabilmek için. */
    public static Map<String, Object> kayitli(Context c, int mevcutKod) {
        try {
            String s = new Kasa(c).guncellemeOku();
            if (s == null || s.isEmpty()) return null;
            Map<String, Object> m = Json.nesneOku(s);
            if (!dogrula(m)) return null;
            if (Json.sayi(m.get("kod"), 0) > mevcutKod) return m;
        } catch (Exception ignored) {
        }
        return null;
    }

    /** "İndir": APK adresini tarayıcıda açar. Kullanıcı APK'yı kendisi indirip kurar. */
    public static String tarayicidaAc(Context c, Map<String, Object> m) {
        try {
            String url = Json.al(m, "url", "");
            if (!url.startsWith("https://github.com/")) return "Geçersiz indirme adresi";
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
            return null;
        } catch (Exception e) {
            return "Tarayıcı açılamadı: " + e.getMessage();
        }
    }

    private static String httpGet(String url) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(7000);
            c.setReadTimeout(7000);
            c.setRequestMethod("GET");
            c.setInstanceFollowRedirects(true);
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("Cache-Control", "no-cache");
            int kod = c.getResponseCode();
            if (kod != 200) return null;
            InputStream in = c.getInputStream();
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int r;
            while ((r = in.read(buf)) > 0) {
                bo.write(buf, 0, r);
                if (bo.size() > 65536) return null;
            }
            in.close();
            return new String(bo.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
