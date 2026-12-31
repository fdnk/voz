#!/bin/bash
# Recibe los permisos del manifiesto final, uno por línea. Falla si aparece internet o cualquiera que no esté en la lista.
LISTA="android.permission.FOREGROUND_SERVICE android.permission.FOREGROUND_SERVICE_DATA_SYNC android.permission.FOREGROUND_SERVICE_MEDIA_PROCESSING android.permission.POST_NOTIFICATIONS android.permission.WAKE_LOCK dev.fdnk.voz.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"
n=0; mal=0; while read -r p; do [ -z "$p" ] && continue; n=$((n + 1)); case " $LISTA " in *" $p "*) echo "  $p";; *) echo "::error::Permiso no permitido en la app: $p"; mal=1;; esac; done
[ $n -ge 5 ] || { echo "::error::No pude leer los permisos del manifiesto"; exit 1; }; exit $mal
