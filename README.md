# Voz

Limpia la voz de tus videos y audios en el propio teléfono o computadora. Saca el ruido de fondo, te dice qué más se puede mejorar y lo guarda listo para subir.

*Free, on-device voice cleanup for videos. Android app and web app, powered by MossFormer2. In English and Spanish, following your device language.*

<p>
  <img src="docs/limpio.png" width="260" alt="Pantalla con el video limpio, la onda de la voz y dos mejoras sugeridas">
  <img src="docs/ajuste.png" width="260" alt="Ajuste Suavizar las S encendido, con su barra y la vista previa">
</p>

- **Privada:** el video nunca sale de tu dispositivo. La app de Android ni siquiera pide permiso de internet.
- **Simple:** elegís un video, esperás y escuchás la diferencia con el original.
- **Sugiere, vos decidís:** detecta voz finita, eses fuertes, sonido a caja o volumen desparejo. Cada mejora se prende, se gradúa y se escucha en el momento.
- **Historial:** en Android, lo que limpiaste queda en la pantalla principal para retocarlo o compartirlo sin esperar de nuevo.
- **En español e inglés**, según el idioma del dispositivo.
- **Gratis**, sin cuenta y sin marca de agua.

## Estado

En desarrollo. **[Bajar la versión de prueba para Android](https://github.com/fdnk/voz/releases/tag/v0.1.16-prueba)** (115 MB, Android 10 o posterior, 64 bits). La versión web está en [fdnk.dev/voz](https://www.fdnk.dev/voz/).

- **Web:** funciona en la PC. Falta probarla en iPhone.
- **Android:** en un teléfono de gama baja (Moto G04), un video de 5 minutos tarda unos 3 en limpiarse. Falta probarla en más modelos.

## Probar la versión web

Hace falta [Node.js](https://nodejs.org) 24. El modelo no está en el código: primero hay que prepararlo, como explica [la guía técnica](docs/desarrollo.md#modelos).

```
cd web
npm install
npm run dev
```

Después abrí http://localhost:5180.

## Cómo funciona

1. [MossFormer2](https://github.com/modelscope/ClearerVoice-Studio) separa la voz del ruido.
2. Un análisis de la voz limpia busca problemas comunes y sugiere ajustes.
3. Los ajustes se aplican en vivo mientras escuchás. Al guardar, se reemplaza el audio y la imagen queda intacta.

La web y Android comparten la interfaz. En Android, la limpieza corre como código nativo y sigue aunque cambies de app.

## Participar

Los errores y las ideas van en [Issues](https://github.com/fdnk/voz/issues). Si algo suena mal, contá qué dispositivo usás y qué ajustes estaban prendidos. No subas audios de otras personas sin su permiso.

## Licencia

[Apache 2.0](LICENSE). El modelo y las bibliotecas que usa Voz tienen sus propias licencias, detalladas en [licencias.txt](web/public/licencias.txt).
