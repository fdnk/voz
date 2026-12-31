# Declaraciones para Play Console

Para copiar en Contenido de la app. Están en inglés donde las lee el equipo de revisión, con la explicación en español.

## Servicios en primer plano

Voz usa un tipo por versión de Android: `dataSync` en Android 10 a 14 y `mediaProcessing` en Android 15 o posterior. Hay que declarar los dos. El mismo video sirve para ambos si se graba en los dos sistemas; si no, uno por tipo.

Los dos hacen lo mismo, siempre porque la persona lo pidió:
- **Limpiar:** empieza al elegir un video o audio. Corre el modelo en el teléfono, tramo por tramo.
- **Guardar:** empieza al tocar «Guardar». Codifica el sonido limpio y escribe la copia en la galería.

### mediaProcessing

Caso de uso: **Media transcoding**.

What the feature does:

```
Voz removes background noise from a video or audio file that the user picks. On Android 15 and later, a mediaProcessing foreground service runs two user-initiated steps. 1) Cleaning: starts as soon as the user picks or shares a file. The app decodes its audio and runs a noise-removal model on the device. 2) Saving: starts when the user taps "Save". The app encodes the cleaned audio to AAC and writes a new video or audio file to the user's media library. A notification shows the progress. The service stops when the step finishes, fails or is canceled. Everything happens on the device; the app has no internet permission.
```

Impact if the task is deferred or interrupted:

```
The user is waiting for the result, and long videos take several minutes, so they often switch apps or turn the screen off. If the task is deferred, nothing happens after the user picks a file or taps "Save". If cleaning is interrupted, the user does not get the cleaned file until they open Voz again; finished segments are kept and cleaning resumes from there. If saving is interrupted, the incomplete file is removed and saving must start over the next time the app is opened.
```

### dataSync

Caso de uso: **Local processing: Other**. Si deja marcar más de uno, sumar **Local processing: Import or export** por el guardado.

What the feature does:

```
On Android 10 to 14, where the mediaProcessing type is not available, Voz uses a dataSync foreground service for local processing of a file the user picks. 1) Cleaning: starts as soon as the user picks or shares a video or audio file. The app decodes its audio and removes background noise with a model that runs on the device. 2) Saving: starts when the user taps "Save" and exports a new file to the user's media library. A notification shows the progress. The service stops when the step finishes, fails or is canceled. No data is sent or received over the network; the app has no internet permission. On Android 15 and later, the app uses mediaProcessing instead.
```

Impact if the task is deferred or interrupted: el mismo texto de `mediaProcessing`.

## Guion del video

Un minuto o menos, en vertical, sin música y sin cortes en los pasos 3 a 7. Subirlo a YouTube como no listado. Usar un video propio de 1 a 2 minutos, sin otras personas ni datos a la vista, y con las notificaciones de otras apps silenciadas.

| Paso | En pantalla | Texto para agregar (inglés) |
| --- | --- | --- |
| 1 | Ajustes > Acerca del teléfono, con la versión de Android | Android 15: mediaProcessing (o Android 14: dataSync) |
| 2 | Abrir Voz | Voz removes background noise from videos |
| 3 | Tocar «Elegir video o audio» y elegir el video | The user picks a video |
| 4 | Se ve «Limpiando tu voz» y el avance. Si aparece el aviso de auriculares, tocar «Entendido» | Cleaning starts: foreground service begins |
| 5 | Ir al inicio del teléfono y abrir otra app | The user switches to another app |
| 6 | Bajar la barra: el aviso «Limpiando tu voz» avanza | Progress notification: processing continues |
| 7 | Esperar «Tu voz ya está limpia» y tocarlo: vuelve a Voz | Done: the service stops |
| 8 | Reproducir, tocar «Escuchar original» y volver | The user compares the result |
| 9 | Tocar «Guardar video», ir al inicio y mostrar el aviso «Guardando» | The user taps Save: foreground service begins |
| 10 | Volver y abrir el video nuevo en la galería | The new video is in the gallery |

El guardado de un video corto puede terminar antes de que se vea el aviso. Por eso conviene uno de más de un minuto.

## Seguridad de los datos

| Pregunta | Respuesta |
| --- | --- |
| ¿La app recopila o comparte alguno de los tipos de datos exigidos? | **No** |
| Política de privacidad | `https://www.fdnk.dev/voz/privacidad/` |

Con «No», Play no pregunta por cifrado en tránsito ni por borrado, y la ficha muestra que no se recopilan ni comparten datos.

Por qué, según el código:
- Play llama recopilar a mandar datos fuera del dispositivo. La app no tiene permiso de internet y GitHub Actions lo controla en cada compilación, tanto en el APK como en el AAB.
- ONNX Runtime trae telemetría. En Voz está apagada: se sacan sus permisos y su componente, y se define `ORT_DISABLE_TELEMETRY=1`.
- El visor web de Android no manda estadísticas de la app (`MetricsOptOut`).
- El historial queda en el espacio privado de la app y fuera de las copias de seguridad (`allowBackup="false"`).
- «Compartir» manda el archivo a la app que elige la persona. Play no lo cuenta como compartir datos, porque lo inicia ella y espera ese resultado.
- La versión web no forma parte de esta declaración.

## Otras secciones

| Sección | Respuesta propuesta |
| --- | --- |
| Anuncios | No contiene anuncios |
| Acceso a la app | Todo está disponible sin restricciones |
| Público objetivo | 13 años o más |
| Clasificación de contenido | Utilidad; «No» a violencia, sexo, drogas, apuestas, contacto entre usuarios, ubicación y compras |
| Compras y pagos | No tiene |
| ID de publicidad | No lo usa |
| App de noticias, salud, finanzas o gobierno | No |
