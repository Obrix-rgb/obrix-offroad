package dev.obrix.offroad;

import android.content.Context;
import android.content.SharedPreferences;

/** Kalıcılık: ayarlar, güncelleme kaydı ve cihaza özgü oyun kimliği (SharedPreferences). */
public final class Kasa {
    private final SharedPreferences sp;

    public Kasa(Context c) {
        this.sp = c.getSharedPreferences("offroad", Context.MODE_PRIVATE);
    }

    public String ayar(String k, String varsayilan) {
        return sp.getString("a_" + k, varsayilan);
    }

    public void ayarYaz(String k, String v) {
        sp.edit().putString("a_" + k, v == null ? "" : v).apply();
    }

    public String guncellemeOku() {
        return sp.getString("guncelleme", "");
    }

    public void guncellemeYaz(String json) {
        sp.edit().putString("guncelleme", json == null ? "" : json).apply();
    }

    /** Cihaza özgü oyun kimliği (16 hex) — ağda eş kimliği olarak kullanılır. */
    public String oyunId() {
        String id = sp.getString("oyun_id", "");
        if (id == null || id.length() < 8) {
            id = Kripto.rastgeleHex(8);
            sp.edit().putString("oyun_id", id).apply();
        }
        return id;
    }
}
