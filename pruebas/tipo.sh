#!/bin/bash
# Corre en emuladores de otras versiones de Android, con el APK sacado del AAB de Google Play: revisa el tipo de servicio y que la limpieza termine.
adb install -g aab/universal.apk && adb install android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk || exit 1
adb logcat -c; adb shell am instrument -w -e class dev.fdnk.voz.TipoTest dev.fdnk.voz.test/androidx.test.runner.AndroidJUnitRunner | tee tipo.txt; grep -q "^OK (" tipo.txt
