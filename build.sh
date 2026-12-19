#!/bin/sh
# Obrix Offroad derleme hattı — Gradle yok: aapt2 + javac + R8 + zipalign + apksigner.
# Arayüz (HTML/CSS/JS + three.js + oyun/*.js) tek dosya assets/oyun.html olarak APK'ya girer.
set -e
cd "$(dirname "$0")"

ANDROID_JAR=${ANDROID_JAR_PATH:-/opt/sdk/platforms/android-34-ext12/android.jar}
R8_JAR=${R8_JAR:-/opt/and/r8.jar}
AAPT2=$(command -v aapt2)
ZIPALIGN=$(command -v zipalign)
APKSIGNER=$(command -v apksigner)

SURUM=$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' app/AndroidManifest.xml | head -1)
KOD=$(sed -n 's/.*android:versionCode="\([^"]*\)".*/\1/p' app/AndroidManifest.xml | head -1)
CIKTI=${1:-/home/agora/Offroad-$SURUM.apk}

rm -rf yap
mkdir -p yap/compiled yap/gen yap/classes yap/dex yap/assets

echo "==> arayüzü birleştir"
python3 tools/build_ui.py app/assets/ui yap/assets/oyun.html

echo "==> aapt2 compile"
"$AAPT2" compile --dir app/res -o yap/compiled/res.zip

echo "==> aapt2 link"
"$AAPT2" link \
  -o yap/base.apk \
  -I "$ANDROID_JAR" \
  --manifest app/AndroidManifest.xml \
  -A yap/assets \
  --java yap/gen \
  --min-sdk-version 26 \
  --target-sdk-version 34 \
  --version-code "$KOD" \
  --version-name "$SURUM" \
  --auto-add-overlay \
  yap/compiled/res.zip

echo "==> javac"
find app/src yap/gen -name '*.java' > yap/kaynaklar.txt
set +e
javac -nowarn -encoding UTF-8 -source 17 -target 17 \
  -classpath "$ANDROID_JAR" \
  -d yap/classes @yap/kaynaklar.txt > yap/javac.log 2>&1
JAVAC_KOD=$?
set -e
grep -v "^Note:" yap/javac.log | head -40 || true
if [ "$JAVAC_KOD" -ne 0 ]; then
  echo "!! javac başarısız (kod $JAVAC_KOD) — yap/javac.log"
  exit 1
fi
for c in MainActivity Kopru Kasa Guncelleme Ag WifiDirect Json Kripto; do
  if [ ! -f "yap/classes/dev/obrix/offroad/$c.class" ]; then
    echo "!! eksik sınıf: $c"
    exit 1
  fi
done

echo "==> R8 (küçültme + karıştırma)"
cat > yap/r8.pro <<'PRO_EOF'
-keepattributes Exceptions,InnerClasses,Signature,EnclosingMethod,*Annotation*
-keep class dev.obrix.offroad.MainActivity { *; }
-keep class dev.obrix.offroad.Kopru { *; }
-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }
-dontwarn android.**
PRO_EOF
find yap/classes -name '*.class' > yap/siniflar.txt
java -cp "$R8_JAR" com.android.tools.r8.R8 \
  --release --min-api 26 --lib "$ANDROID_JAR" \
  --pg-conf yap/r8.pro --pg-map-output yap/mapping.txt \
  --output yap/dex @yap/siniflar.txt
ls -la yap/dex/classes.dex

# --- kapı: manifest bileşeni dex'te olmalı (R8 silmiş olamaz) ---
for c in MainActivity; do
  if ! grep -a -q "Ldev/obrix/offroad/$c;" yap/dex/classes.dex; then
    echo "!! R8 bileşeni silmiş: $c"
    exit 1
  fi
  echo "   bileşen dex'te: $c"
done
if ! grep -a -q "Ldev/obrix/offroad/Kopru;" yap/dex/classes.dex; then
  echo "!! R8 köprüyü silmiş: Kopru"
  exit 1
fi
if ! grep -a -q "JavascriptInterface" yap/dex/classes.dex; then
  echo "!! @JavascriptInterface anotasyonu kalmamış"
  exit 1
fi

echo "==> paketle"
cp yap/base.apk yap/unsigned.apk
( cd yap/dex && zip -q -X ../unsigned.apk classes.dex )

# --- kapılar: arayüz tek dosya olmalı, ham kaynak sızmamalı ---
if ! unzip -l yap/unsigned.apk | grep -q 'assets/oyun.html'; then
  echo "!! assets/oyun.html eksik"
  exit 1
fi
if unzip -l yap/unsigned.apk | grep -Eq 'assets/(ui|.*\.(css))' || unzip -l yap/unsigned.apk | grep -Eq 'assets/oyun/'; then
  echo "!! ham arayüz dosyası APK'ya sızmış"
  exit 1
fi
BOYUT=$(unzip -l yap/unsigned.apk | grep 'assets/oyun.html' | awk '{print $1}')
if [ "$BOYUT" -lt 500000 ]; then
  echo "!! oyun.html beklenenden küçük ($BOYUT bayt) — three.js gömülmemiş olabilir"
  exit 1
fi
echo "   oyun.html: $BOYUT bayt"

"$ZIPALIGN" -p -f 4 yap/unsigned.apk yap/aligned.apk

echo "==> imzala"
if [ ! -f keys/offroad.jks ]; then
  keytool -genkeypair -keystore keys/offroad.jks \
    -storepass offroad2026 -keypass offroad2026 -alias offroad \
    -keyalg RSA -keysize 2048 -validity 10950 \
    -dname "CN=Obrix Offroad, OU=Obrix, O=Obrix, L=Adana, C=TR" 2>&1 | tail -3
fi

"$APKSIGNER" sign --ks keys/offroad.jks --ks-pass pass:offroad2026 \
  --key-pass pass:offroad2026 --ks-key-alias offroad \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$CIKTI" yap/aligned.apk

"$APKSIGNER" verify --print-certs "$CIKTI" | head -4
echo
echo "APK: $CIKTI ($(stat -c%s "$CIKTI") bayt) sürüm $SURUM ($KOD)"
