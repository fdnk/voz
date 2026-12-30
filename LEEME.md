# Voz
PWA que limpia el audio de un video en el propio dispositivo (MossFormer2) y permite ajustar la voz.

    cd web && npm install && npm run dev      # http://localhost:5180
    npm run build && npm run preview          # versión final, http://localhost:5181

- `web/src/app.js` interfaz · `medios.js` leer y guardar video · `audio/` diagnóstico y ajustes · `motor/` MossFormer2
- Modelos (no van al repositorio): poner `fp16.onnx` e `int8.onnx` en `modelos/`, correr `preparar.py fp16|int8` ahí y después `partir.py` desde esta carpeta.
- Con placa gráfica usa fp16; en teléfonos sin aceleración, int8.
- Publicación: ningún archivo de `dist/` supera los 25 MB de Cloudflare; `_headers` activa varios hilos.

## Orden de los ajustes
Graves → caja → cuerpo → claridad → agudos → volumen parejo → S → volumen final. El orden en sí no cambia el resultado (medido en `pruebas/orden.mjs`); lo que hacía volver las S era que quitar caja las sube 3,6 a 4,4 dB frente a la voz. `ganS` en `web/src/audio/sonido.js` lo compensa.
Lo mismo pasa con el ruido de las pausas (sube 2 a 3 dB al quitar caja): `ganP` las baja justo eso. Limpiar después de los ajustes, o dos veces, se probó y no ayuda.

## Publicar una prueba (sólo con permiso)
Desde `voz/web`: `npx vite build`, `npx wrangler login` (lo autoriza el dueño de la cuenta) y `npx wrangler pages deploy dist --project-name voz-prueba`. `_headers` lleva `noindex` mientras sea prueba: sacarlo al lanzar.

## App de Android (`android/`)
La misma interfaz de `web/`, dentro de la app y sin permiso de internet. La limpieza corre nativa (`Senal.java` y `Limpiar.java` son copia fiel de `web/src/motor/`; si cambia uno, cambia el otro, y `Cotejo` lo verifica). `web/src/nativo.js` conecta ambas partes; `web/pruebas/android.html` imita al teléfono en la PC.
Se compila en GitHub Actions, que además recorre la app en un emulador. El modelo se baja de la publicación `modelo-v1` del repositorio. `prueba.keystore` firma sólo versiones de prueba.
