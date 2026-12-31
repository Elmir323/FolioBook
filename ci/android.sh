#!/usr/bin/env bash
set -euo pipefail
sdk="${ANDROID_HOME:?}"
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
mkdir -p out/classes
"$tools/aapt2" compile --dir mobile/res -o out/resources.zip
"$tools/aapt2" link -o out/unsigned.apk -I "$platform" --manifest mobile/AndroidManifest.xml -A dist out/resources.zip
javac --release 8 -cp "$platform" -d out/classes mobile/*.java
"$tools/d8" --lib "$platform" --min-api 26 --output out $(find out/classes -name '*.class')
(cd out && zip -q unsigned.apk classes.dex)
"$tools/zipalign" -f 4 out/unsigned.apk out/aligned.apk
# The first standalone installer is retained as a fixed bootstrap.
# Further web releases must never replace it with an APK signed by another key.
if [[ -n "${SHABASH_KEYSTORE:-}" ]]; then
    printf %s "$SHABASH_KEYSTORE" | base64 -d >out/release.jks
else
    export STORE_PASSWORD="$(openssl rand -hex 24)"
    keytool -genkeypair -alias shabash -keyalg RSA -keysize 3072 -validity 15000 \
      -dname 'CN=Shabash Android' -storepass:env STORE_PASSWORD -keystore out/release.jks
fi
"$tools/apksigner" sign --ks out/release.jks --ks-pass env:STORE_PASSWORD --out Shabash-2.apk out/aligned.apk
"$tools/apksigner" verify --verbose --print-certs Shabash-2.apk
"$tools/aapt" dump badging Shabash-2.apk | head -n 1 || true
unzip -tq Shabash-2.apk
