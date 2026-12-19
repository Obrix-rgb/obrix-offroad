package dev.obrix.offroad;

import java.io.DataInputStream;
import java.io.OutputStream;
import java.net.Socket;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Ag taşıma katmanı testi (JVM, loopback): çerçeve + el sıkışma + mesaj + gzip + ayrılma.
 *  Kullanım: java -cp /tmp/agtest dev.obrix.offroad.TestAg */
public final class TestAg {
    static int gecen = 0, kalan = 0;

    static void ok(String ad, boolean kosul) { ok(ad, kosul, null); }

    static void ok(String ad, boolean kosul, String ek) {
        if (kosul) { gecen++; System.out.println("  OK  " + ad + (ek == null ? "" : " - " + ek)); }
        else { kalan++; System.out.println("  HATA " + ad + (ek == null ? "" : " - " + ek)); }
    }

    static final class D implements Ag.Dinleyici {
        final List<String> olaylar = Collections.synchronizedList(new java.util.ArrayList<String>());
        volatile String sonMesaj = null;
        volatile String esAd = null;
        volatile String bilgi = null;

        public Map<String, Object> merhaba() {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("t", "merhaba"); m.put("n", "host0001"); m.put("ad", "Ali"); m.put("port", 41988L); m.put("kod", 10000L);
            return m;
        }
        public boolean merhabaKabul(Map<String, Object> m) {
            olaylar.add("kabul:" + Json.al(m, "n", "") + ":" + Json.al(m, "ad", ""));
            return true;
        }
        public void mesaj(Ag.Es es, Map<String, Object> m) {
            olaylar.add("mesaj:" + Json.al(m, "t", ""));
            sonMesaj = Json.al(m, "t", "") + "|" + Json.al(m, "buyuk", "").length() + "|" + Json.al(m, "m", "");
        }
        public void esEklendi(Ag.Es es) { olaylar.add("esEklendi:" + es.nodeId); esAd = es.ad; }
        public void esGitti(Ag.Es es) { olaylar.add("esGitti:" + es.nodeId); }
        public void bilgi(String s) { bilgi = s; }
        public Map<String, Object> ilan() { return null; }
        public void ilanGeldi(String ip, Map<String, Object> m) { }
    }

    static boolean bekle(java.util.function.BooleanSupplier k, long ms) throws Exception {
        long son = System.currentTimeMillis() + ms;
        while (System.currentTimeMillis() < son) {
            if (k.getAsBoolean()) return true;
            Thread.sleep(20);
        }
        return k.getAsBoolean();
    }

    public static void main(String[] a) throws Exception {
        D d = new D();
        Ag sunucu = new Ag("host0001", d);
        sunucu.baslat();
        int port = Ag.bosPort(Ag.ILK_PORT, Ag.PORT_ADEDI);
        boolean dinliyor = sunucu.dinleBaslat(port);
        ok("dinleyici açıldı", dinliyor && sunucu.dinliyor() && sunucu.port() == port, "port " + port);

        Socket s = new Socket("127.0.0.1", port);
        s.setTcpNoDelay(true);
        DataInputStream in = new DataInputStream(s.getInputStream());
        OutputStream out = s.getOutputStream();

        Map<String, Object> mer = d.merhaba();
        mer.put("n", "client01"); mer.put("ad", "Veli");
        Ag.cerceveYaz(out, mer);
        Map<String, Object> cevap = Ag.cerceveOku(in);
        ok("sunucu merhaba gönderdi", "merhaba".equals(cevap.get("t")) && "host0001".equals(cevap.get("n")), Json.yaz(cevap));

        ok("esEklendi olayı", bekle(() -> d.esAd != null, 2000), "ad=" + d.esAd);
        ok("es adı doğru", "Veli".equals(d.esAd));

        Ag.Es es = sunucu.esBul("client01");
        ok("esBul çalışıyor", es != null && !es.kapali);
        es.gonder(Json.nesne("t", "dunya", "harita", "kar", "tohum", 4242L));
        Map<String, Object> dunya = Ag.cerceveOku(in);
        ok("istemciye dunya gitti", "dunya".equals(dunya.get("t")) && Json.sayi(dunya.get("tohum"), 0) == 4242, Json.yaz(dunya));

        // küçük mesaj
        Map<String, Object> kucuk = new LinkedHashMap<String, Object>();
        kucuk.put("t", "d"); kucuk.put("x", 1.5); kucuk.put("m", "selam");
        Ag.cerceveYaz(out, kucuk);
        ok("mesaj olayı", bekle(() -> d.sonMesaj != null, 2000), d.sonMesaj);
        ok("küçük mesaj içeriği", "d|0|selam".equals(d.sonMesaj), d.sonMesaj);

        // büyük mesaj (gzip yolu: > 2048 bayt)
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 400; i++) sb.append("kartopu-");
        Map<String, Object> buyuk = new LinkedHashMap<String, Object>();
        buyuk.put("t", "d"); buyuk.put("buyuk", sb.toString()); buyuk.put("m", "x");
        Ag.cerceveYaz(out, buyuk);
        ok("büyük (gzip) mesaj", bekle(() -> d.sonMesaj != null && d.sonMesaj.startsWith("d|" + sb.length() + "|"), 2000),
                d.sonMesaj == null ? "yok" : d.sonMesaj.substring(0, Math.min(20, d.sonMesaj.length())));

        // bilinmeyen tür: taşıma katmanı yalnız iletir (anlamı arayüz yönetir)
        Map<String, Object> yabanci = new LinkedHashMap<String, Object>();
        yabanci.put("t", "baska");
        Ag.cerceveYaz(out, yabanci);
        ok("bilinmeyen tür dinleyiciye iletildi", bekle(() -> d.olaylar.contains("mesaj:baska"), 2000), d.olaylar.toString());

        // istemci kapatınca esGitti gelir
        s.close();
        ok("istemci kapatınca esGitti", bekle(() -> d.olaylar.contains("esGitti:client01"), 3000), d.olaylar.toString());

        // hatalı sürüm → merhabaKabul false yapılsın diye ayrı sunucu gerekmez: aynı dinleyiciyi kullan,
        // merhabaKabul her zaman true; sadece kapanışı sına.
        sunucu.dinleDurdur();
        ok("dinleyici kapandı", !sunucu.dinliyor());
        sunucu.durdur();

        // çerçeve gidiş-dönüş (bellek içi)
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("t", "test"); m.put("sayi", 42L); m.put("metin", "ğüşiöç");
        java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
        Ag.cerceveYaz(bo, m);
        Map<String, Object> geri = Ag.cerceveOku(new DataInputStream(new java.io.ByteArrayInputStream(bo.toByteArray())));
        ok("çerçeve gidiş-dönüş (Türkçe)", "ğüşiöç".equals(Json.al(geri, "metin", "")) && Json.sayi(geri.get("sayi"), 0) == 42, Json.yaz(geri));

        System.out.println("\n" + gecen + " geçti, " + kalan + " kaldı");
        System.exit(kalan == 0 ? 0 : 1);
    }
}
