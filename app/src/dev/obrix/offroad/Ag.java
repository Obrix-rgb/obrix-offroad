package dev.obrix.offroad;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;

/**
 * Taşıma katmanı: TCP sunucusu (oda sahibi), TCP istemcisi (odaya katılan),
 * UDP yayın keşfi (aynı ağdaki odalar) ve oda ilanı.
 * Protokolün anlamı (merhaba/kabul, dunya, durum, sohbet…) arayüzdedir (ag.js).
 */
public final class Ag {
    public static final int ILK_PORT = 41988;
    public static final int PORT_ADEDI = 10;
    public static final int KESIF_PORT = 41990;

    public interface Dinleyici {
        Map<String, Object> merhaba();

        boolean merhabaKabul(Map<String, Object> m);

        void mesaj(Es es, Map<String, Object> m);

        void esEklendi(Es es);

        void esGitti(Es es);

        void bilgi(String s);

        /** Oda ilanı (host iken) — null ise yayınlanmaz. */
        Map<String, Object> ilan();

        /** Ağdan bir oda ilanı geldi (istemci tarafı). */
        void ilanGeldi(String ip, Map<String, Object> m);
    }

    public static final class Es {
        public final Socket soket;
        public final DataInputStream in;
        public final OutputStream out;
        public final boolean baslatti;
        public String nodeId = "";
        public String ad = "";
        public int port;
        public long sonGorulme = System.currentTimeMillis();
        public boolean kapali;

        Es(Socket s, boolean b, InputStream i, OutputStream o) {
            soket = s;
            baslatti = b;
            in = new DataInputStream(new BufferedInputStream(i));
            out = new BufferedOutputStream(o);
        }

        public String ip() {
            return soket.getInetAddress().getHostAddress();
        }

        public synchronized void gonder(Map<String, Object> m) {
            if (kapali) return;
            try {
                cerceveYaz(out, m);
            } catch (Exception e) {
                kapat();
            }
        }

        public synchronized void kapat() {
            if (kapali) return;
            kapali = true;
            try {
                soket.close();
            } catch (Exception ignored) {
            }
        }
    }

    private final String dugumId;
    private final Dinleyici dinleyici;
    private final ConcurrentHashMap<String, Es> esler = new ConcurrentHashMap<>();
    private final ExecutorService havuz = Executors.newCachedThreadPool();
    private final ScheduledExecutorService zamanlayici = Executors.newSingleThreadScheduledExecutor();
    private volatile boolean kesifCalisiyor;
    private volatile boolean dinliyor;
    private volatile int port;
    private ServerSocket sunucu;
    private DatagramSocket kesifSoketi;

    public Ag(String dugumId, Dinleyici dinleyici) {
        this.dugumId = dugumId;
        this.dinleyici = dinleyici;
    }

    public int port() {
        return port;
    }

    public boolean dinliyor() {
        return dinliyor;
    }

    /** UDP keşif döngüsünü ve bakım zamanlayıcısını başlatır (uygulama açıkken sürekli). */
    public void baslat() {
        if (kesifCalisiyor) return;
        kesifCalisiyor = true;
        havuz.execute(new Runnable() {
            public void run() {
                kesifDongusu();
            }
        });
        zamanlayici.scheduleAtFixedRate(new Runnable() {
            public void run() {
                bakim();
            }
        }, 8, 8, TimeUnit.SECONDS);
    }

    /** TCP dinleyicisini açar (oda sahibi). Verilen port kullanılamazsa false. */
    public synchronized boolean dinleBaslat(int hedefPort) {
        dinleDurdur();
        try {
            sunucu = new ServerSocket();
            sunucu.setReuseAddress(true);
            sunucu.bind(new InetSocketAddress(hedefPort));
            port = hedefPort;
            dinliyor = true;
            havuz.execute(new Runnable() {
                public void run() {
                    kabulDongusu();
                }
            });
            return true;
        } catch (Exception e) {
            port = 0;
            dinliyor = false;
            dinleyici.bilgi("Dinleyici başlatılamadı: " + e.getMessage());
            return false;
        }
    }

    /** Odayı kapat: dinleyici + tüm eş bağlantıları. */
    public synchronized void dinleDurdur() {
        dinliyor = false;
        port = 0;
        ServerSocket s = sunucu;
        sunucu = null;
        if (s != null) {
            try {
                s.close();
            } catch (Exception ignored) {
            }
        }
        tumunuKapat();
    }

    public void durdur() {
        kesifCalisiyor = false;
        dinleDurdur();
        try {
            if (kesifSoketi != null) kesifSoketi.close();
        } catch (Exception ignored) {
        }
        havuz.shutdownNow();
        zamanlayici.shutdownNow();
    }

    public Es esBul(String nodeId) {
        Es e = esler.get(nodeId);
        return e != null && !e.kapali ? e : null;
    }

    public List<Es> esler() {
        return new ArrayList<>(esler.values());
    }

    public void herkeseGonder(Map<String, Object> m) {
        for (Es e : esler.values()) {
            if (!e.kapali) e.gonder(m);
        }
    }

    public void gonder(String id, Map<String, Object> m) {
        if ("*".equals(id)) {
            herkeseGonder(m);
            return;
        }
        Es e = esBul(id);
        if (e != null) e.gonder(m);
    }

    public void tumunuKapat() {
        for (Es e : esler.values()) e.kapat();
        esler.clear();
    }

    /** Verilen adresteki odaya bağlan (tek port). */
    public void baglan(final String ip, final int hedefPort) {
        if (ip == null || ip.isEmpty() || hedefPort <= 0) return;
        havuz.execute(new Runnable() {
            public void run() {
                if (baglanDene(ip, hedefPort, 4000)) return;
                dinleyici.bilgi("Bağlanılamadı: " + ip + ":" + hedefPort);
            }
        });
    }

    /** Adresteki odayı port aralığında ara (Wi-Fi Direct grup adresi için). */
    public void baglanAra(final String ip) {
        if (ip == null || ip.isEmpty()) return;
        havuz.execute(new Runnable() {
            public void run() {
                for (int p = ILK_PORT; p < ILK_PORT + PORT_ADEDI; p++) {
                    if (baglanDene(ip, p, 400)) return;
                }
                dinleyici.bilgi("Bu adreste oda bulunamadı — karşı taraf 'Oda Kur'a basmış olmalı");
            }
        });
    }

    private boolean baglanDene(String ip, int hedefPort, int zamanAsimi) {
        Socket s = null;
        try {
            s = new Socket();
            s.connect(new InetSocketAddress(ip, hedefPort), zamanAsimi);
            s.setTcpNoDelay(true);
            Es es = new Es(s, true, s.getInputStream(), s.getOutputStream());
            es.gonder(dinleyici.merhaba());
            okuDongu(es);
            return true;
        } catch (Exception e) {
            try {
                if (s != null) s.close();
            } catch (Exception ignored) {
            }
            return false;
        }
    }

    private void kabulDongusu() {
        while (dinliyor) {
            try {
                final Socket s = sunucu.accept();
                s.setTcpNoDelay(true);
                final Es es = new Es(s, false, s.getInputStream(), s.getOutputStream());
                havuz.execute(new Runnable() {
                    public void run() {
                        okuDongu(es);
                    }
                });
            } catch (Exception e) {
                if (!dinliyor) break;
                try {
                    Thread.sleep(200);
                } catch (InterruptedException ie) {
                    break;
                }
            }
        }
    }

    private void okuDongu(Es es) {
        boolean eklendi = false;
        try {
            es.soket.setSoTimeout(12000);
            Map<String, Object> m = cerceveOku(es.in);
            if (!"merhaba".equals(m.get("t")) || !dinleyici.merhabaKabul(m)) {
                es.kapat();
                return;
            }
            es.nodeId = Json.al(m, "n", "");
            es.ad = Json.al(m, "ad", "");
            es.port = (int) Json.sayi(m.get("port"), 0);
            if (!es.baslatti) es.gonder(dinleyici.merhaba());

            synchronized (esler) {
                Es mevcut = esler.get(es.nodeId);
                if (mevcut != null && !mevcut.kapali) {
                    boolean yeniKazanir = es.baslatti
                            ? dugumId.compareTo(es.nodeId) < 0
                            : es.nodeId.compareTo(dugumId) < 0;
                    if (!yeniKazanir) {
                        es.kapat();
                        return;
                    }
                    esler.remove(es.nodeId);
                    mevcut.kapat();
                    dinleyici.esGitti(mevcut);
                }
                esler.put(es.nodeId, es);
            }
            es.soket.setSoTimeout(0);
            esklendiBildir(es);
            eklendi = true;
            while (kesifCalisiyor && !es.kapali) {
                Map<String, Object> x = cerceveOku(es.in);
                es.sonGorulme = System.currentTimeMillis();
                dinleyici.mesaj(es, x);
            }
        } catch (Exception e) {
            // bağlantı koptu ya da el sıkışma başarısız
        } finally {
            es.kapat();
            boolean cikarildi = false;
            synchronized (esler) {
                if (!es.nodeId.isEmpty() && esler.get(es.nodeId) == es) {
                    esler.remove(es.nodeId);
                    cikarildi = true;
                }
            }
            if (eklendi && cikarildi) dinleyici.esGitti(es);
        }
    }

    private void esklendiBildir(Es es) {
        try {
            dinleyici.esEklendi(es);
        } catch (Exception ignored) {
        }
    }

    private void bakim() {
        long simdi = System.currentTimeMillis();
        for (Es e : esler.values()) {
            if (e.kapali) continue;
            if (simdi - e.sonGorulme > 45000) {
                e.kapat();
                continue;
            }
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("t", "canli");
            e.gonder(p);
        }
    }

    // ------------------------------------------------------------------ keşif (UDP yayın)
    private void kesifDongusu() {
        DatagramSocket s = null;
        try {
            s = new DatagramSocket(null);
            s.setReuseAddress(true);
            s.bind(new InetSocketAddress(KESIF_PORT));
            s.setBroadcast(true);
            s.setSoTimeout(1000);
            kesifSoketi = s;
            byte[] al = new byte[2048];
            long son = 0;
            while (kesifCalisiyor) {
                long simdi = System.currentTimeMillis();
                if (simdi - son > 2000) {
                    son = simdi;
                    Map<String, Object> ilan = dinleyici.ilan();
                    if (ilan != null) {
                        byte[] veri = Json.yaz(ilan).getBytes(StandardCharsets.UTF_8);
                        for (String b : yayinAdresleri()) {
                            try {
                                s.send(new DatagramPacket(veri, veri.length, InetAddress.getByName(b), KESIF_PORT));
                            } catch (Exception ignored) {
                            }
                        }
                    }
                }
                try {
                    DatagramPacket p = new DatagramPacket(al, al.length);
                    s.receive(p);
                    String metin = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8);
                    Map<String, Object> m = Json.nesneOku(metin);
                    if ("ilan".equals(m.get("t")) && !dugumId.equals(Json.al(m, "n", ""))) {
                        dinleyici.ilanGeldi(p.getAddress().getHostAddress(), m);
                    }
                } catch (SocketTimeoutException e) {
                    // sıradaki tur
                }
            }
        } catch (Exception e) {
            dinleyici.bilgi("Ağ keşfi başlatılamadı: " + e.getMessage());
        } finally {
            if (s != null) s.close();
        }
    }

    // ------------------------------------------------------------------ çerçeve
    static void cerceveYaz(OutputStream o, Map<String, Object> m) throws IOException {
        byte[] ham = Json.yaz(m).getBytes(StandardCharsets.UTF_8);
        byte[] govde = ham;
        int bayrak = 0;
        if (ham.length > 2048) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            GZIPOutputStream gz = new GZIPOutputStream(bo);
            gz.write(ham);
            gz.close();
            govde = bo.toByteArray();
            bayrak = 1;
        }
        synchronized (o) {
            DataOutputStream d = new DataOutputStream(o);
            d.writeInt(govde.length);
            d.writeByte(bayrak);
            d.write(govde);
            d.flush();
        }
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> cerceveOku(DataInputStream in) throws IOException {
        int n = in.readInt();
        if (n <= 0 || n > 6_000_000) throw new IOException("çerçeve boyu");
        int bayrak = in.readUnsignedByte();
        byte[] b = new byte[n];
        in.readFully(b);
        if ((bayrak & 1) != 0) {
            GZIPInputStream gz = new GZIPInputStream(new ByteArrayInputStream(b));
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int r;
            int toplam = 0;
            while ((r = gz.read(buf)) > 0) {
                toplam += r;
                if (toplam > 12_000_000) throw new IOException("açılmış çerçeve çok büyük");
                bo.write(buf, 0, r);
            }
            b = bo.toByteArray();
        }
        Object o = Json.ayristir(new String(b, StandardCharsets.UTF_8));
        if (!(o instanceof Map)) throw new IOException("JSON nesne değil");
        return (Map<String, Object>) o;
    }

    // ------------------------------------------------------------------ yardımcılar
    public static List<String> yayinAdresleri() {
        LinkedHashSet<String> l = new LinkedHashSet<>();
        l.add("255.255.255.255");
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InterfaceAddress ia : ni.getInterfaceAddresses()) {
                    InetAddress b = ia.getBroadcast();
                    if (b != null) l.add(b.getHostAddress());
                }
            }
        } catch (Exception ignored) {
        }
        return new ArrayList<>(l);
    }

    public static List<String> yerelAdresler() {
        List<String> l = new ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InterfaceAddress ia : ni.getInterfaceAddresses()) {
                    InetAddress a = ia.getAddress();
                    if (a != null && a.getAddress().length == 4 && a.isSiteLocalAddress()) {
                        String s = a.getHostAddress();
                        if (!l.contains(s)) l.add(s);
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return l;
    }

    public static int bosPort(int bas, int adet) {
        for (int p = bas; p < bas + adet; p++) {
            ServerSocket s = null;
            try {
                s = new ServerSocket();
                s.setReuseAddress(true);
                s.bind(new InetSocketAddress(p));
                return p;
            } catch (Exception ignored) {
            } finally {
                if (s != null) try {
                    s.close();
                } catch (Exception ignored) {
                }
            }
        }
        return 0;
    }
}
