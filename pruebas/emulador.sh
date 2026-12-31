#!/bin/bash
# Corre dentro del emulador de GitHub: instala, recorre la app y trae los resultados.
A=android/app/build/outputs/apk; mkdir -p resultados
adb install -g $A/debug/app-x86_64-debug.apk && adb install $A/androidTest/debug/app-debug-androidTest.apk || exit 1
adb shell settings put global hide_error_dialogs 1; adb logcat -c; adb shell am instrument -w dev.fdnk.voz.test/androidx.test.runner.AndroidJUnitRunner | tee resultados/prueba.txt
adb logcat -d -s Voz AndroidRuntime chromium > resultados/registro.txt; adb shell dumpsys package com.google.android.webview | grep versionName | head -1 | tee -a resultados/prueba.txt
for f in 1-auriculares.png 1-limpiando.png 2-listo.png 3-ajuste.png 4-guardado.png falla.png salida.mp4 trabajo/entrada.f32 trabajo/limpio.f32; do adb exec-out "run-as dev.fdnk.voz cat cache/$f 2>/dev/null" > resultados/$(basename $f); [ -s resultados/$(basename $f) ] || rm resultados/$(basename $f); done
grep "limpieza:" resultados/registro.txt; grep -q "^OK (" resultados/prueba.txt || { tail -40 resultados/registro.txt; exit 1; }
