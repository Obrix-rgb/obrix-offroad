import dev.obrix.offroad.Guncelleme;
import dev.obrix.offroad.Json;

import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.Map;

/** update.json dosyasını Guncelleme.dogrula ile denetler (JVM'de, Android'siz).
 *  Kullanım: java -cp ... TestGuncelleme <update.json> [beklenenKod] */
public final class TestGuncelleme {
    public static void main(String[] a) throws Exception {
        String s = new String(Files.readAllBytes(Paths.get(a[0])), "UTF-8");
        Map<String, Object> m = Json.nesneOku(s);
        boolean ok = Guncelleme.dogrula(m);
        System.out.println("imza doğrulandı: " + ok + " | kod=" + Json.sayi(m.get("kod"), 0) + " ad=" + Json.al(m, "ad", ""));
        // imza metni bozulursa doğrulama başarısız olmalı
        m.put("ad", Json.al(m, "ad", "") + "x");
        System.out.println("bozuk içerik reddedildi: " + (!Guncelleme.dogrula(m)));
        if (!ok || Guncelleme.dogrula(m)) System.exit(1);
    }
}
