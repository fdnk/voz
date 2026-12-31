# Desarrollo

    cd web && npm install
    npm run dev                          # http://localhost:5180
    npm run build && npm run preview     # versión final, http://localhost:5181

- `web/src/app.js`: interfaz
- `web/src/medios.js`: leer y guardar el video
- `web/src/audio/`: diagnóstico y ajustes
- `web/src/motor/`: MossFormer2
- `android/`: app de Android
- `modelos/`: preparación del modelo
- `pruebas/`: comprobaciones

## Modelos

No van en el código. Salen de la [conversión a ONNX de MossFormer2_SE_48K](https://huggingface.co/moonbox-dev/MossFormer2_SE_48K-ONNX). Hace falta Python con `onnx`, `onnxruntime` y `numpy`.

1. Guardá las versiones fp16 e int8 como `modelos/fp16.onnx` y `modelos/int8.onnx`.
2. Dentro de `modelos/`, corré `python preparar.py fp16` y `python preparar.py int8`.
3. En `web/`, corré `npm install`.
4. Desde la raíz del proyecto, corré `python modelos/partir.py`. Deja las partes en `web/public/modelo/`.

Con placa gráfica se usa fp16; en dispositivos sin aceleración, int8. El int8 ya preparado para Android está en la publicación [`modelo-v1`](https://github.com/fdnk/voz/releases/tag/modelo-v1).

## Idiomas

Español si el dispositivo está en español; si no, inglés. `web/src/idioma.js` tiene las traducciones, con el texto en español como clave, y las frases del pie. En el código los textos van dentro de `t("…")`; los fijos de `index.html` se traducen solos, salvo los marcados con `data-fijo`. `node pruebas/idioma.mjs` avisa si falta alguno. Los avisos de Android están en `res/values/` (inglés) y `res/values-es/`. En la web, `?lang=en` o `?lang=es` fuerza un idioma.

## Orden de los ajustes

Graves → caja → cuerpo → claridad → agudos → volumen parejo → S → pausas → volumen final.

El orden en sí no cambia el resultado (medido con `pruebas/orden.mjs`). Quitar caja sube las S entre 3,6 y 4,4 dB frente a la voz; `ganS`, en `web/src/audio/sonido.js`, lo compensa. También sube el ruido de las pausas, y `ganP` lo baja en la misma medida. Limpiar después de los ajustes, o dos veces, se probó y no ayuda.

## App de Android

Muestra la misma interfaz de `web/`, incluida dentro de la app. La limpieza corre nativa: `Senal.java` y `Limpiar.java` son copia fiel de `web/src/motor/`. Si cambia uno, tiene que cambiar el otro; `Cotejo` lo verifica. La diferencia es que Android limpia varios tramos a la vez, uno por núcleo, y la web de a uno. `web/src/nativo.js` conecta ambas partes y `web/pruebas/android.html` imita al teléfono en la PC.

ONNX Runtime para Android trae telemetría encendida y agrega permisos de internet al compilar. Voz saca esos permisos y su `TelemetryInitializer` en el manifiesto, y `Motor.java` define `ORT_DISABLE_TELEMETRY=1` antes de cargarlo. `pruebas/permisos.sh` hace fallar la compilación si aparece cualquier permiso fuera de la lista. En la web no hay telemetría.

`Proyecto.java` guarda cada trabajo en su carpeta: sonido original, sonido limpio, tramos terminados y ajustes. De ahí salen el historial y el retomar cuando Android cierra la app. Conserva hasta 20 trabajos o 1 GB y siempre deja 500 MB libres; borra primero los más viejos.

GitHub Actions la compila en cada cambio de `main`, recorre la app en un emulador con una voz sintética y compara el resultado con el de la web.

`prueba.keystore` es pública y firma sólo versiones de prueba. Cualquiera puede firmar con ella: no instales un APK de prueba que venga de otro lado.

La versión para Google Play es un AAB aparte (`gradle bundleRelease`), firmado con una clave de subida que llega por secretos de GitHub y nunca está en el repositorio. Sin ella no compila. `pruebas/aab.sh` lo revisa y saca de él el APK que se prueba en Android 10 y 14. Los pasos y el material para la tienda están en [docs/play](play/pasos.md).

## Publicar la web

La web va en `www.fdnk.dev/voz`, como archivos estáticos de Cloudflare Workers. `web/wrangler.jsonc` define la ruta: Cloudflare atiende sólo `/voz` y el resto del dominio sigue en su servidor.

En `web/`: `npm run build` y después `npx wrangler deploy`, con sesión iniciada en la cuenta dueña del dominio. Antes hay que generar `web/public/modelo/`, que no está en el repositorio (ver `modelos/`).

Ningún archivo puede superar los 25 MB. `_headers` activa el uso de varios núcleos y, por ahora, pide a los buscadores que no indexen el sitio: hay que sacar esa línea al lanzar.
