#!/bin/bash
# Corre dentro del emulador de GitHub: instala, recorre la app y trae los resultados.
A=android/app/build/outputs/apk; mkdir -p resultados
adb install -g $A/debug/app-x86_64-debug.apk && adb install $A/androidTest/debug/app-debug-androidTest.apk || exit 1
adb shell settings put global hide_error_dialogs 1; adb shell cmd locale set-app-locales dev.fdnk.voz --user 0 --locales es; adb shell cmd locale get-app-locales dev.fdnk.voz --user 0; adb logcat -c; adb shell am instrument -w -e class dev.fdnk.voz.RecorridoTest dev.fdnk.voz.test/androidx.test.runner.AndroidJUnitRunner | tee resultados/prueba.txt
adb logcat -d -s Voz AndroidRuntime chromium > resultados/registro.txt; adb shell dumpsys package com.google.android.webview | grep versionName | head -1 | tee -a resultados/prueba.txt
V=$(adb shell run-as dev.fdnk.voz ls no_backup/trabajo | tr -d '\r' | grep '^[0-9]' | head -1)
for f in cache/{1-auriculares,1-limpiando,2-listo,3-ajuste,4-guardado,7-historial,8-audio,9-deslizar,falla}.png cache/salida.mp4 no_backup/trabajo/$V/{entrada,limpio}.f32; do D=resultados/$(basename $f); adb exec-out "run-as dev.fdnk.voz cat $f 2>/dev/null" > $D; [ -s $D ] || rm $D; done
grep "limpieza:" resultados/registro.txt; grep -q "^OK (" resultados/prueba.txt || { tail -40 resultados/registro.txt; exit 1; }
for q in limpieza guardado; do grep -q "primer plano: $q, tipo 8192" resultados/registro.txt || { echo "FALLA: $q no usó mediaProcessing"; exit 1; }; done; echo "Android 15: mediaProcessing al limpiar y al guardar"
bash pruebas/cierre.sh && bash pruebas/ingles.sh
