// El español es el original y hace de clave. Cualquier otro idioma ve la versión en inglés.
// El idioma lo elige index.html antes de dibujar. pruebas/idioma.mjs revisa que no falte ninguna traducción.
export const LANG = document.documentElement.lang === "en" ? "en" : "es";

export const EN = {
  // Portada
  "Voz: sacale el ruido a tus videos": "Voz: remove the noise from your videos", "Volver al inicio": "Back to home",
  "Que se escuche": "Let them hear", "solo tu voz.": "just your voice.", "Elegir video o audio": "Choose video or audio", "Gratis. Nada se sube a internet.": "Free. Nothing gets uploaded.", "Soltalo acá": "Drop it here",
  // Historial
  "Historial": "History", "Deslizá uno para borrarlo. Lo que guardaste sigue en tu galería.": "Swipe one to delete it. Anything you saved stays in your gallery.", "Borrar todo el historial": "Delete all history", "¿Borrar todo?": "Delete all?", "Borrado": "Deleted", "Deshacer": "Undo", "Hoy, {h}": "Today, {h}", "Ayer": "Yesterday", "Guardado": "Saved", "Sin guardar": "Not saved",
  // Limpieza
  "Cargando el video": "Loading your video", "Cargando el audio": "Loading your audio", "Preparando todo": "Getting everything ready", "Descarga única: {p} %": "One-time download: {p}%", "Limpiando tu voz": "Cleaning your voice", "Empezando": "Starting", "Cancelar": "Cancel",
  "Unos segundos más": "A few more seconds", "Faltan unos {n} segundos": "About {n} seconds left", "Falta alrededor de un minuto": "About a minute left", "Faltan unos {n} minutos": "About {n} minutes left",
  "Tocá otra vez para cancelar": "Tap again to cancel", "Se está guardando. Tocá otra vez para cancelar": "Still saving. Tap again to cancel",
  // Auriculares
  "Mejor con auriculares": "Better with headphones", "Buscalos mientras se limpia tu voz: el parlante esconde detalles.": "Grab them while your voice is being cleaned: speakers hide details.", "Entendido": "Got it", "¡Listo!": "All set!", "Vas a poder escuchar todos los detalles.": "You'll hear every detail.", "Tu voz ya está limpia. Ponételos para notar qué cambió y elegir bien los ajustes.": "Your voice is clean. Put them on to hear what changed and pick the right settings.",
  // Reproducción
  "Reproducir": "Play", "Pausar": "Pause", "Posición": "Position", "Retroceder 5 segundos": "Back 5 seconds", "Escuchar original": "Hear original", "Original": "Original",
  // Ajustes
  "Puede sonar mejor": "It could sound better", "Tu voz ya suena bien": "Your voice already sounds good", "Activar todas": "Turn all on", "Quitar todas": "Turn all off", "Más ajustes": "More settings", "Usar los de la última vez": "Use last time's settings",
  "Quitar sonido a caja": "Remove boxy sound", "Suena como dentro de un cuarto chico": "Sounds like you're in a tiny room", "Aclarar la voz": "Make it clearer", "Las palabras se oyen tapadas": "Words sound muffled", "Dar cuerpo": "Add warmth", "La voz suena finita": "Your voice sounds thin",
  "Bajar agudos": "Reduce treble", "El sonido es punzante": "The sound is piercing", "Bajar graves": "Reduce bass", "La voz retumba": "Your voice booms", "Suavizar las S": "Soften the S sounds", "Las S silban": "S sounds hiss", "Emparejar el volumen": "Even out the volume", "Hay frases más bajas que otras": "Some phrases are quieter than others",
  "Picos: S y parecidos. Gris: lo que se quita": "Peaks: S and similar sounds. Gray: what's removed", "Gris: lo que se quita": "Gray: what's removed", "Gris: baja. Blanco: sube": "Gray: lowered. White: raised", "Blanco: lo que se agrega": "White: what's added",
  "poco": "less", "mucho": "more", "{t}: cuánto": "{t}: amount", "Escuchar sin esto": "Hear without this", "Escuchar el ejemplo {n}": "Play example {n}",
  "El micrófono saturó al grabar. Eso no se puede arreglar: la próxima, alejá un poco el teléfono.": "The recording is distorted because it was too loud. That can't be fixed: next time, move the phone back a little.",
  // Guardar
  "Guardar video": "Save video", "Guardar audio": "Save audio", "Guardando": "Saving", "Compartir": "Share", "Descargar": "Download", "Descargar de nuevo": "Download again", "voz limpia": "clean voice",
  "Listo, está en tu galería.": "Done. It's in your gallery.", "Listo, está en tu música.": "Done. It's in your music.", "Listo. El volumen ya quedó justo para redes.": "Done. The volume is just right for social media.", "Listo, está en tus descargas.": "Done. It's in your downloads.", "No pude guardar el archivo. Fijate si tenés espacio libre y probá de nuevo.": "Couldn't save the file. Check that you have free space and try again.",
  // Errores
  "Ese video no tiene sonido.": "That video has no sound.", "Dura más de 20 minutos. Probá con uno más corto.": "It's over 20 minutes long. Try a shorter one.", "Es demasiado corto.": "It's too short.", "No pude abrir ese archivo. Probá con un video MP4 o un audio MP3 o M4A.": "Couldn't open that file. Try an MP4 video, or an MP3 or M4A audio.", "No encontré una voz en ese archivo.": "Couldn't find a voice in that file.",
  "Se cortó la descarga. Revisá tu conexión y volvé a elegir el archivo.": "The download was interrupted. Check your connection and choose the file again.", "Este dispositivo no pudo terminar la limpieza. Cerrá otras apps y probá de nuevo.": "This device couldn't finish cleaning. Close other apps and try again.", "Volvé a elegir el archivo. Lo que ya se limpió está guardado.": "Choose the file again. What was already cleaned is saved.",
  // Acerca de
  "Hecho por": "Made by", "Acerca de": "About", "Cerrar": "Close", "Versión {v}": "Version {v}", "Limpia la voz de tus videos sin que salgan de tu dispositivo. Gratis y de código abierto.": "Cleans up the voice in your videos without them ever leaving your device. Free and open source.",
  "Conocé a quién la hizo": "Meet the maker", "Código fuente": "Source code", "Privacidad": "Privacy", "Política de privacidad completa": "Full privacy policy", "Licencias": "Licenses",
  "Tus videos y audios se procesan en tu dispositivo y no se envían a ningún lado. No hay cuenta, anuncios ni estadísticas de uso.": "Your videos and audio are processed on your device and aren't sent anywhere. There are no accounts, ads or usage tracking.",
  "La app no tiene permiso para usar internet. El historial queda en tu teléfono y lo borrás cuando quieras.": "The app has no permission to use the internet. Your history stays on your phone, and you can delete it whenever you want.",
  "Tu navegador sólo descarga la página y el programa que limpia.": "Your browser only downloads the page and the cleaning software.",
  "No pude abrir las licencias.": "Couldn't open the licenses."
};

// Frases del pie. No son traducciones literales: cada idioma tiene las suyas.
export const FRASES = {
  es: [
    "Tu vecino taladra. Tu video no se entera.", "Los perros ladran, vos seguís grabando.", "La moto pasó. En tu video, no.", "El ventilador puede quedarse prendido.", "Grabado en la cocina. Suena a estudio.", "Sin cuenta, sin anuncios, sin vueltas.",
    "Acercá el teléfono: es el mejor micrófono gratis.", "La heladera no tenía nada para decir.", "¿Camión? ¿Qué camión?", "El viento también quería salir en el video.", "El loro pide derecho a réplica.", "Una frazada en la pared también saca eco.", "Funciona hasta en modo avión.", "Menos ruido, más vos."
  ],
  en: [
    "Your neighbor is drilling. Your video has no idea.", "Dogs bark. You keep recording.", "The motorbike went by. Not in your video.", "You can leave the fan on.", "Recorded in the kitchen. Sounds like a studio.", "No account, no ads, no fuss.",
    "Get the phone closer: it's the best free mic.", "The fridge had nothing to say anyway.", "Truck? What truck?", "The wind wanted to be in the video too.", "The parrot demands a right of reply.", "A blanket on the wall helps with echo, too.", "Even works in airplane mode.", "Less noise, more you."
  ]
}[LANG];

export const t = (s, v = {}) => { let r = s; if (LANG === "en") { r = EN[s] ?? s; if (import.meta.env.DEV && !(s in EN)) console.error("Falta traducir:", s); } return r.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m); };

// Traduce los textos fijos de index.html.
export function traducirPagina() {
  if (LANG === "en") {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, n => n.parentElement.closest("script,style,[data-fijo]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
    for (let n; (n = w.nextNode()); ) { const s = n.data.trim(); if (/\p{L}/u.test(s)) n.data = n.data.replace(s, () => t(s)); }
    for (const e of document.querySelectorAll("[aria-label]")) e.setAttribute("aria-label", t(e.getAttribute("aria-label"))); document.title = t(document.title);
  }
  document.documentElement.classList.add("ya");
}
