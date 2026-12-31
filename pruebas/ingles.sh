#!/bin/bash
# Con la app en inglés: portada, limpieza con su aviso, "About" y sus enlaces.
P=dev.fdnk.voz; R=resultados; falla() { echo "FALLA: $1"; adb exec-out screencap -p > $R/falla-ingles.png; cat $R/pantalla.xml 2>/dev/null | grep -oE 'text="[^"]+"' | head -40; adb logcat -d -s Voz AndroidRuntime | tail -30; exit 1; }
leer() { adb shell am force-stop com.google.android.apps.nexuslauncher; adb shell uiautomator dump /sdcard/p.xml > /dev/null 2>&1; adb exec-out cat /sdcard/p.xml > $R/pantalla.xml; }
ver() { for _ in $(seq 20); do leer; grep -qF "$1" $R/pantalla.xml && return; sleep 1; done; falla "no se ve: $1"; }
tocar() { ver "$1"; local c=$(tr '>' '\n' < $R/pantalla.xml | grep -F "$1" | tail -1 | grep -oE 'bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]"' | grep -oE '[0-9]+' | tr '\n' ' '); set -- $c; adb shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2)); }
adb shell am force-stop $P; adb shell cmd locale set-app-locales $P --user 0 --locales en; adb logcat -c
adb shell am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n $P/.MainActivity > /dev/null
ver "Choose video or audio"; ver "History"; sleep 2; adb exec-out screencap -p > $R/10-ingles.png; echo "portada en inglés"
tocar "Made by"; ver "Source code"; ver "Version 0.1."; tocar "Licenses"; ver "MossFormer2"; adb exec-out screencap -p > $R/11-acerca.png; echo "About: licencias a la vista"
tocar "Meet the maker"; sleep 5; adb shell dumpsys activity activities | grep -E "topResumedActivity" | grep -v $P | grep . && echo "fdnk.dev abre en el navegador" || falla "el enlace no abrió el navegador"
ID=$(adb shell content query --uri content://media/external/video/media --projection _id:_display_name | grep "larga.mp4" | sed 's/.*_id=\([0-9]*\).*/\1/' | head -1)
adb shell am force-stop $P; adb shell run-as $P rm -rf no_backup/trabajo; adb shell am start -n $P/.MainActivity -a android.intent.action.SEND -t video/mp4 --eu android.intent.extra.STREAM content://media/external/video/media/$ID > /dev/null
for _ in $(seq 60); do adb shell dumpsys notification --noredact | grep -qF "Cleaning your voice" && { OK=1; break; }; sleep 1; done; [ -n "$OK" ] || falla "el aviso no está en inglés"; echo "aviso en inglés"
adb exec-out screencap -p > $R/12-limpiando-ingles.png; adb shell am force-stop $P
