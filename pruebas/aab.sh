#!/bin/bash
# Revisa el AAB para Google Play y deja en android/app/build/aab/ un APK sacado de él, con la clave de prueba, para probarlo en el emulador.
set -eo pipefail; AAB=$1; D=android/app/build/aab; mkdir -p $D; falla() { echo "::error::$1"; exit 1; }
gh release download 1.18.3 -R google/bundletool -p bundletool-all-1.18.3.jar -O $D/bundletool.jar --clobber; echo "a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29  $D/bundletool.jar" | sha256sum -c
bt() { java -jar $D/bundletool.jar "$@"; }; dato() { bt dump manifest --bundle=$AAB --xpath="$1"; }
echo "Permisos:"; dato '/manifest/uses-permission/@android:name' | bash pruebas/permisos.sh
if dato '/manifest/application/provider/@android:name' | grep -i telemetry; then falla "ONNX Runtime volvió a incluir su telemetría"; fi
C=$(dato '/manifest/@android:versionCode'); echo "Versión $(dato '/manifest/@android:versionName'), código $C, para API $(dato '/manifest/uses-sdk/@android:targetSdkVersion')"
[ "$C" = $((GITHUB_RUN_NUMBER * 100 + GITHUB_RUN_ATTEMPT)) ] || falla "versionCode inesperado: $C"
huella() { keytool -printcert "$@" | grep -m1 "SHA256:" | tr -d ' \t'; }; F=$(huella -jarfile $AAB); keytool -exportcert -keystore android/app/prueba.keystore -storepass android -alias prueba -file $D/prueba.cer 2> /dev/null; P=$(huella -file $D/prueba.cer)
[ -n "$F" ] && [ -n "$P" ] && [ "$F" != "$P" ] || falla "el AAB no está firmado o usa la clave de prueba"; echo "Firma $F"
unzip -Z1 $AAB > $D/lista.txt; A=$(grep -oP '^base/lib/\K[^/]+' $D/lista.txt | sort -u | xargs); [ "$A" = "arm64-v8a x86_64" ] || falla "arquitecturas: $A"; echo "Arquitecturas: $A"
grep -q '^base/assets/modelo.onnx$' $D/lista.txt && grep -q '^base/assets/www/index.html$' $D/lista.txt || falla "falta el modelo o la interfaz"
bt dump config --bundle=$AAB | grep -q PAGE_ALIGNMENT_16K || falla "sin alineación de 16 KB"
mkdir -p $D/so; unzip -qo $AAB 'base/lib/*' -d $D/so; for f in $D/so/base/lib/*/*.so; do readelf -lW $f | awk -v f=${f#$D/so/base/} '$1=="LOAD"{if(strtonum($NF)<16384)m=1;n++}END{print "  "f (m||!n?" NO":"")" admite páginas de 16 KB";exit m||!n}' || falla "$f no admite páginas de 16 KB"; done
K="--ks=android/app/prueba.keystore --ks-pass=pass:android --ks-key-alias=prueba --key-pass=pass:android"
bt build-apks --bundle=$AAB --output=$D/todos.apks $K; echo "Descarga desde Play:"; bt get-size total --apks=$D/todos.apks --dimensions=ABI
bt build-apks --mode=universal --bundle=$AAB --output=$D/uno.apks $K; unzip -qo $D/uno.apks universal.apk -d $D
unzip -v $D/universal.apk assets/modelo.onnx | grep -q Stored || falla "el modelo quedó comprimido y la app no podría abrirlo"; echo "El modelo va sin comprimir"
