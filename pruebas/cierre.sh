#!/bin/bash
# Mata la app limpiando y guardando, como hace Android cuando falta memoria, y revisa que retome sin perder el trabajo.
P=dev.fdnk.voz; R=resultados; falla() { echo "FALLA: $1"; adb exec-out screencap -p > $R/falla-cierre.png; adb logcat -d -s Voz AndroidRuntime | tail -40; exit 1; }
esperar() { for _ in $(seq $2); do adb logcat -d -s Voz | grep -qF "$1" && return; sleep 1; done; falla "no llegó: $1"; }
pid() { adb shell pidof $P | tr -d '\r'; }
hechos() { adb exec-out "run-as $P sh -c 'cat no_backup/trabajo/\$(ls no_backup/trabajo | grep ^[0-9] | tail -1)/tramos.bin 2>/dev/null'" | tr -dc '\001' | wc -c; } # sólo las marcas: si el archivo no está, el mensaje de error no cuenta
despejar() { adb shell am force-stop com.google.android.apps.nexuslauncher; sleep 1; } # su cartel de error tapa la app
abrir() { adb shell am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n $P/.MainActivity > /dev/null; }
matar() { adb shell run-as $P kill -9 "$(pid)"; sleep 2; }
fuera() { adb shell input keyevent HOME; sleep 1; }
ID=$(adb shell content query --uri content://media/external/video/media --projection _id:_display_name | grep larga.mp4 | sed 's/.*_id=\([0-9]*\).*/\1/' | head -1); [ -n "$ID" ] || falla "falta el video largo"
adb shell am force-stop $P; adb shell run-as $P rm -rf no_backup/trabajo # si no, `hechos` cuenta los tramos del trabajo anterior
adb logcat -c
adb shell am start -n $P/.MainActivity -a android.intent.action.SEND -t video/mp4 --eu android.intent.extra.STREAM content://media/external/video/media/$ID > /dev/null
for _ in $(seq 120); do [ "$(hechos)" -ge 5 ] && break; sleep 1; done; [ "$(hechos)" -ge 5 ] || falla "no empezó a limpiar"

fuera; A=$(pid); adb shell am kill $P; sleep 2; [ "$(pid)" = "$A" ] || falla "Android pudo cerrarla mientras limpiaba"; echo "limpiando en segundo plano: protegida"
N=$(hechos); matar; adb logcat -c; abrir; esperar "retoma la limpieza:" 60; adb logcat -d -s Voz | grep -o "retoma la limpieza.*"; esperar "limpieza: audio" 240; sleep 6
despejar; adb shell input keyevent BACK; sleep 2 # cierra el aviso de auriculares
adb logcat -c; adb shell input tap 540 2220; sleep .3; fuera; A=$(pid); adb shell dumpsys activity services $P | grep -q "Resguardo" && echo "guardando en segundo plano: protegida" || echo "guardó antes de poder mirarlo"
adb shell am kill $P; esperar "Guardado:" 90; [ "$(pid)" = "$A" ] || falla "Android pudo cerrarla mientras guardaba"
sleep 3; matar; adb logcat -c; abrir; esperar "Retoma: voz ya limpia" 60; sleep 6; adb exec-out screencap -p > $R/5-retomado.png
adb logcat -d -s Voz | grep -q "limpieza: audio" && falla "limpió de nuevo"; echo "después de guardar: retoma lo ya guardado"

# Cierre en pleno guardado: se cambia un ajuste para poder guardar otra vez
despejar; adb shell input tap 960 1605; sleep 3; adb logcat -c; adb shell input tap 540 2220; sleep .4; matar; abrir; esperar "Retoma: voz ya limpia" 60; esperar "Guardado:" 90; echo "cierre durante el guardado: lo terminó solo"
sleep 2; adb exec-out screencap -p > $R/6-guardado-solo.png; adb shell content query --uri content://media/external/video/media --projection _display_name:is_pending:_size | grep "larga - voz"
