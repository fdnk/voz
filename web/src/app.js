import { leer, guardar, ErrorMedio } from "./medios.js"; import { Sonido, Voz, IDS } from "./audio/sonido.js"; import { picos, dibujar } from "./onda.js"; import { momentos, dibujarAjuste } from "./audio/momentos.js"; import { nativo, ObreroNativo } from "./nativo.js"; import { t, LANG, FRASES, traducirPagina } from "./idioma.js";
traducirPagina();
const $ = i => document.getElementById(i), B = document.body, N = 240, SR = 48000, son = new Sonido();
const TEXTO = {
  caja: ["Quitar sonido a caja", "Suena como dentro de un cuarto chico"], claridad: ["Aclarar la voz", "Las palabras se oyen tapadas"], cuerpo: ["Dar cuerpo", "La voz suena finita"],
  brillo: ["Bajar agudos", "El sonido es punzante"], retumbe: ["Bajar graves", "La voz retumba"], s: ["Suavizar las S", "Las S silban"], nivel: ["Emparejar el volumen", "Hay frases más bajas que otras"]
};
const LEYENDA = { s: "Picos: S y parecidos. Gris: lo que se quita", caja: "Gris: lo que se quita", retumbe: "Gris: lo que se quita", brillo: "Gris: lo que se quita", nivel: "Gris: baja. Blanco: sube" };
const ERRORES = { "sin-audio": "Ese video no tiene sonido.", largo: "Dura más de 20 minutos. Probá con uno más corto.", corto: "Es demasiado corto.", formato: "No pude abrir ese archivo. Probá con un video MP4 o un audio MP3 o M4A.", "sin-voz": "No encontré una voz en ese archivo.", descarga: "Se cortó la descarga. Revisá tu conexión y volvé a elegir el archivo.", motor: "Este dispositivo no pudo terminar la limpieza. Cerrá otras apps y probá de nuevo." };
let obrero = null, espera = null, medio = null, trabajo = 0, pRuido = null, pVoz = null, resultado = null, ui = {}, sug = [], candado = null, activa = null;

/* ---------- motor ---------- */
function motor() {
  if (obrero) return obrero; obrero = nativo ? new ObreroNativo() : new Worker(new URL("./motor/obrero.js", import.meta.url), { type: "module" });
  obrero.onmessage = ({ data: m }) => espera?.(m); obrero.onerror = e => { e.preventDefault(); espera?.({ tipo: "error", mensaje: e.message || "motor" }); }; return obrero;
}
const apagarMotor = () => { obrero?.terminate(); obrero = null; espera = null; };
const reloj = s => s < 8 ? t("Unos segundos más") : s < 55 ? t("Faltan unos {n} segundos", { n: Math.ceil(s / 5) * 5 }) : s < 90 ? t("Falta alrededor de un minuto") : t("Faltan unos {n} minutos", { n: Math.round(s / 60) });
const progreso = (que, cuanto, p) => { $("que").textContent = que; $("cuanto").textContent = cuanto; $("avance").style.setProperty("--p", p); };

function limpiarAudio(x, vivo, extra) {
  return new Promise((si, no) => {
    const w = motor(); espera = m => {
      if (!vivo()) return;
      if (m.tipo === "modelo") progreso(t("Preparando todo"), m.p < 1 ? t("Descarga única: {p} %", { p: Math.round(m.p * 100) }) : "", m.p);
      else if (m.tipo === "preparando") { progreso(t("Limpiando tu voz"), t("Empezando"), 0); avisarAuriculares(); }
      else if (m.tipo === "avance") {
        progreso(t("Limpiando tu voz"), m.faltan < 0 ? t("Empezando") : reloj(m.faltan ?? m.seg / m.p * (1 - m.p)), m.p);
        const w = x.length / N, a = Math.floor(m.en / w), z = Math.min(N, Math.ceil((m.en + (m.largo ?? m.trozo.length)) / w)), q = m.picos || picos(m.trozo, Math.max(1, z - a)); for (let i = a; i < z; i++) pVoz[i] = Math.max(pVoz[i], q[i - a] * escala); pintar();
      } else if (m.tipo === "hecho") { console.info("Limpieza:", m.info); si(m.audio); } else if (m.tipo === "error") { console.error(m.mensaje); apagarMotor(); no(new ErrorMedio(m.mensaje.startsWith("descarga") ? "descarga" : "motor")); }
    }; w.postMessage({ tipo: "limpiar", audio: x, ...extra });
  });
}
let escala = 1;
async function abrir(archivo, p) {
  if (!archivo) return; if (nativo && !p) { p = nativo.buscar(archivo.name, archivo.size); } // si ya se limpió, no se limpia de nuevo
  const yo = ++trabajo, vivo = () => yo === trabajo; son.parar(); son.despertar().catch(() => {}); motor().postMessage({ tipo: "abrir" }); $("error").hidden = true; limpiarResultado();
  paso("proceso"); progreso(archivo.type.startsWith("video") ? t("Cargando el video") : t("Cargando el audio"), "", 0); pRuido = new Float32Array(N); pVoz = new Float32Array(N); URL.revokeObjectURL($("video").src); $("video").src = URL.createObjectURL(archivo); if (nativo) $("video").addEventListener("loadedmetadata", e => { e.target.currentTime = 0.01; }, { once: true }); B.classList.toggle("solo-audio", !archivo.type.startsWith("video")); pintar();
  try {
    candado = await navigator.wakeLock?.request("screen").catch(() => null);
    if (p) console.info("Retoma:", p.limpio ? "voz ya limpia" : "limpieza a medias"); const m = await leer(archivo, { listo: p ? await nativo.traer("entrada.f32") : null }); if (!vivo()) return; medio = m; m.tam = p?.tam ?? archivo.size; B.classList.toggle("solo-audio", !m.video); if (Voz.lufs(m.audio) < -60) throw new ErrorMedio("sin-voz");
    pRuido = picos(m.audio, N); escala = .95 / Math.max(...pRuido, 1e-4); pRuido = pRuido.map(v => v * escala); pintar(); progreso(t("Preparando todo"), "", 0);
    const y = p?.limpio ? await nativo.traer("limpio.f32") : await limpiarAudio(m.audio, vivo, { seguir: !!p, ficha: { nombre: archivo.name, tipo: archivo.type, tam: m.tam, E: p?.E } }); if (!vivo()) return; if (Voz.lufs(y) < -50) throw new ErrorMedio("sin-voz");
    const A = son.cargar(m.audio, y); pVoz = picos(y, N).map(v => v * escala); m.audio = null; armar(A); if (p?.E) { for (const k of IDS) if (p.E[k]) son.E[k] = p.E[k]; son.aplicar(); refrescar(); } if (p?.guardado) mostrarGuardado(p.guardado, p.tipoGuardado); anotar(); paso("listo"); pintar(); $("play").focus({ preventScroll: true });
    if (cascos.open && !cascos.classList.contains("puestos")) $("cascos-texto").textContent = t("Tu voz ya está limpia. Ponételos para notar qué cambió y elegir bien los ajustes.");
    if (p?.guardando === 1) $("guardar").onclick(null, 2); // Android cerró la app mientras guardaba
  } catch (e) { if (!vivo()) return; if (!(e instanceof ErrorMedio)) console.error(e); inicio(t(ERRORES[e.motivo] || ERRORES.formato), e.motivo === "motor"); } finally { if (vivo()) { candado?.release().catch(() => {}); candado = null; } }
}
function paso(p) { B.dataset.paso = p; $("inicio").hidden = $("firma").hidden = p !== "inicio"; $("editor").hidden = p === "inicio"; scrollTo(0, 0); }
// Al volver al inicio lo terminado queda en el historial. Lo que está a medias se descarta, salvo que se pida conservarlo.
function inicio(error, conservar) { if (nativo && B.dataset.paso === "listo") { anotar(); if (guardando) nativo.soltar(); } trabajo++; cascos.close(); acerca.close(); son.parar(); if (B.dataset.paso === "proceso") apagarMotor(); clearTimeout(porAnotar); if (nativo && !conservar) nativo.dejar(); $("archivo").value = ""; $("error").hidden = !error; $("error").textContent = error || ""; paso("inicio"); B.classList.remove("suena"); muestra(); frase(); historial(); }

/* ---------- lo que se recuerda si Android cierra la app ---------- */
let porAnotar = 0, guardando = false;
function anotar(extra) { clearTimeout(porAnotar); porAnotar = 0; if (!nativo || !medio) return; const a = medio.archivo; nativo.anotar({ nombre: a.name, tipo: a.type, tam: medio.tam, E: son.E, guardado: resultado?.uri, tipoGuardado: resultado?.tipo, ...extra }); }

/* ---------- aviso de auriculares ---------- */
// La app de Android sabe si hay auriculares puestos. El navegador no lo dice: ahí se avisa una sola vez.
const cascos = $("auriculares"); let mira = 0;
function avisarAuriculares() {
  if (nativo ? nativo.auriculares() : localStorage.auriculares) return; if (!nativo) localStorage.auriculares = 1;
  cascos.classList.remove("puestos"); $("cascos-titulo").textContent = t("Mejor con auriculares"); $("cascos-texto").textContent = t("Buscalos mientras se limpia tu voz: el parlante esconde detalles."); cascos.showModal(); clearInterval(mira);
  if (nativo) mira = setInterval(() => { if (!nativo.auriculares()) return; clearInterval(mira); cascos.classList.add("puestos"); $("cascos-titulo").textContent = t("¡Listo!"); $("cascos-texto").textContent = t("Vas a poder escuchar todos los detalles."); setTimeout(() => cascos.close(), 1400); }, 700);
}
cascos.onclose = () => clearInterval(mira); cascos.onclick = e => { if (e.target === cascos) cascos.close(); }; $("cascos-ok").onclick = () => cascos.close();

/* ---------- ajustes ---------- */
function armar(A) {
  sug = A.diag.slice(0, 3); activa = null; const ids = sug.map(d => d.id); ui = {}; $("sugeridos").replaceChildren(...sug.map(d => fila(d.id, d))); $("resto").replaceChildren(...IDS.filter(k => !ids.includes(k)).map(k => fila(k, A.diag.find(d => d.id === k))));
  $("resumen").textContent = sug.length ? t("Puede sonar mejor") : t("Tu voz ya suena bien"); $("todas").hidden = sug.length < 2; $("mas").open = false; $("anterior").hidden = !localStorage.ajustes;
  $("aviso").hidden = A.M.saturacion <= .5; $("aviso").textContent = t("El micrófono saturó al grabar. Eso no se puede arreglar: la próxima, alejá un poco el teléfono."); $("pos").max = son.dur; $("guardar").querySelector("span").textContent = medio.video ? t("Guardar video") : t("Guardar audio"); refrescar();
}
function fila(k, d) {
  const el = document.createElement("div"), [tit, sub] = TEXTO[k].map(x => t(x)), max = Voz.AJUSTES[k].max; el.className = "fila";
  el.innerHTML = `<label><span><strong>${tit}</strong>${d ? `<small>${sub}</small>` : ""}</span><input type="checkbox" role="switch"></label><div class="cuanto" hidden><span>${t("poco")}</span><input type="range" min="1" max="100" aria-label="${t("{t}: cuánto", { t: tit })}"><span>${t("mucho")}</span></div>
<div class="previa" hidden><canvas aria-hidden="true"></canvas><p>${t(LEYENDA[k] || "Blanco: lo que se agrega")}</p><div><span class="chips"></span><button type="button" class="ficha sin" aria-pressed="false">${t("Escuchar sin esto")}</button></div></div>`;
  const [chk, sl] = el.querySelectorAll("input"), u = ui[k] = { chk, sl, caja: sl.parentElement, previa: el.querySelector(".previa"), cv: el.querySelector("canvas"), sin: el.querySelector(".sin"), max, M: null, n: 0 };
  chk.onchange = () => { const e = son.E[k]; e.on = chk.checked; if (e.on && !e.v) e.v = d ? d.rec : max * .4; if (e.on) { elegir(k); cambio(); probar(k, u.n); } else { if (activa === k) { activa = null; if (son.tramo) pausar(); } cambio(); } };
  sl.oninput = () => { son.E[k].v = sl.value / 100 * max; const otra = activa !== k; elegir(k); cambio(); if (!son.suena || (otra && son.tramo)) probar(k, u.n); };
  u.sin.onclick = () => { son.sin = son.sin === k ? null : k; son.original = false; son.aplicar(); refrescar(); if (!son.suena) probar(k, u.n); }; return el;
}
// Vista previa: repite los momentos donde más se nota el ajuste que se está tocando.
function elegir(k) {
  const u = ui[k]; activa = k; if (u.M) return; u.M = momentos(son.A, k);
  u.previa.querySelector(".chips").replaceChildren(...u.M.map((_, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "ficha"; b.setAttribute("aria-label", t("Escuchar el ejemplo {n}", { n: i + 1 })); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z" fill="currentColor"/><path class="i-pausa" d="M8 5v14M16 5v14"/></svg>${i + 1}`; b.onclick = () => sonando(u, i) ? pausar() : probar(k, i); return b; }));
}
const sonando = (u, i) => son.suena && !!u.M && !!son.tramo && son.tramo === u.M[i];
function probar(k, i) { const u = ui[k]; if (!u.M?.length) { if (!son.suena) tocar(); return; } u.n = i; tocar(undefined, u.M[i]); }
function cambio() { son.original = false; son.sin = null; son.aplicar(); limpiarResultado(); refrescar(); clearTimeout(porAnotar); porAnotar = setTimeout(anotar, 400); }
function refrescar() {
  for (const k in ui) { const u = ui[k], e = son.E[k], v = Math.round(e.v / u.max * 100); u.chk.checked = e.on; u.caja.hidden = !e.on; u.sl.value = v; u.sl.style.setProperty("--v", v + "%"); u.previa.hidden = !e.on || activa !== k; u.sin.setAttribute("aria-pressed", son.sin === k); }
  const todo = sug.length && sug.every(d => son.E[d.id].on); $("todas").textContent = todo ? t("Quitar todas") : t("Activar todas"); $("original").setAttribute("aria-pressed", son.original); $("cartel").hidden = !son.original; pintar();
}

/* ---------- reproducción ---------- */
const v = $("video");
async function tocar(o, tramo) { await son.tocar(o, tramo); sincronizar(true); estado(); cuadro(); }
function pausar() { son.parar(); v.pause(); estado(); pintar(); }
function estado() { B.classList.toggle("suena", son.suena); $("play").setAttribute("aria-label", son.suena ? t("Pausar") : t("Reproducir")); for (const k in ui) ui[k].M && ui[k].previa.querySelectorAll(".chips button").forEach((b, i) => b.setAttribute("aria-pressed", sonando(ui[k], i))); }
function sincronizar(ya) { // el sonido manda; la imagen lo sigue
  if (!medio?.video) return; const p = son.pos(), dif = v.currentTime - p; if (ya || Math.abs(dif) > .25) { v.currentTime = p; v.playbackRate = 1; } else v.playbackRate = Math.abs(dif) > .04 ? (dif > 0 ? .94 : 1.06) : 1; if (son.suena && v.paused && !v.ended) v.play().catch(() => {});
}
let ultimo = 0; function cuadro(t = 0) { if (!son.suena) return; if (t - ultimo > 250) { ultimo = t; sincronizar(); } pintar(); requestAnimationFrame(cuadro); }
son.volver = () => { v.pause(); v.currentTime = 0; estado(); pintar(); };
const mmss = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
function pintar() { if (!pRuido) return; const listo = B.dataset.paso === "listo", p = listo ? son.pos() : 0; dibujar($("barras"), { ruido: pRuido, voz: pVoz, pos: listo && (p > 0 || son.suena) ? p / son.dur : 1, original: listo && son.original, tramo: listo && son.tramo?.map(t => t / son.dur) }); if (listo) { if (activa && ui[activa].M?.length) dibujarAjuste(ui[activa].cv, son, activa, ui[activa].M[ui[activa].n]); $("pos").value = p; $("pos").setAttribute("aria-valuetext", mmss(p)); $("tiempo").innerHTML = `${mmss(p)}<i> / ${mmss(son.dur)}</i>`; } }
const ir = o => { o = Voz.clamp(o, 0, son.dur); if (son.suena) tocar(o); else { son.off = o; if (medio.video) v.currentTime = o; pintar(); } };
$("play").onclick = $("grande").onclick = () => { if (B.dataset.paso === "listo") son.suena ? pausar() : tocar(); };
$("atras").onclick = () => tocar(son.pos() - 5); $("pos").oninput = e => ir(+e.target.value);
$("original").onclick = () => { son.original = !son.original; son.sin = null; son.aplicar(); refrescar(); if (!son.suena) tocar(); };
$("todas").onclick = () => { const on = !sug.every(d => son.E[d.id].on); for (const d of sug) son.E[d.id] = { on, v: son.E[d.id].v || d.rec }; if (!on) { activa = null; if (son.tramo) pausar(); } cambio(); if (on && !son.suena) tocar(); };
$("anterior").onclick = () => { son.E = { ...son.neutro(), ...JSON.parse(localStorage.ajustes) }; cambio(); if (!son.suena) tocar(); };

/* ---------- guardar ---------- */
function mostrarGuardado(uri, tipo) { resultado = { uri, tipo }; $("compartir").hidden = false; $("compartir").onclick = () => nativo.compartir(uri, tipo); $("bajar").hidden = true; $("guardar").hidden = true; $("listo").hidden = false; $("nota-pie").textContent = medio.video ? t("Listo, está en tu galería.") : t("Listo, está en tu música."); }
function limpiarResultado() { if (resultado?.url) URL.revokeObjectURL(resultado.url); resultado = null; $("listo").hidden = true; $("guardar").hidden = false; $("nota-pie").textContent = ""; }
$("guardar").onclick = async (_, veces = 1) => {
  const b = $("guardar"), s = b.querySelector("span"), antes = s.textContent, av = p => b.style.setProperty("--p", p), yo = trabajo; b.disabled = guardando = true; $("panel").inert = true; s.textContent = t("Guardando"); $("nota-pie").textContent = "";
  if (son.suena) pausar(); son.sin = null; refrescar();
  try {
    if (nativo) { anotar({ guardando: veces }); nativo.resguardar(true); }
    if (IDS.some(k => son.E[k].on)) localStorage.ajustes = JSON.stringify(son.E);
    const y = await son.final(), r = (av(.1), await guardar(medio, y, p => av(.1 + .9 * p), nativo?.salida)); if (yo !== trabajo) return;
    if (nativo) { mostrarGuardado(nativo.cerrar(), r.tipo); anotar(); nativo.avisarGuardado(!!medio.video); console.info("Guardado:", r.nombre); return; } r.url = URL.createObjectURL(r.blob); resultado = r; const f = new File([r.blob], r.nombre, { type: r.blob.type }), puede = matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [f] });
    const a = $("bajar"); a.href = r.url; a.download = r.nombre; $("compartir").hidden = !puede; $("compartir").onclick = () => navigator.share({ files: [f] }).catch(e => { if (e.name !== "AbortError") a.click(); }); b.hidden = true; $("listo").hidden = false; a.textContent = puede ? t("Descargar") : t("Descargar de nuevo"); if (!puede) a.click();
    $("nota-pie").textContent = puede ? t("Listo. El volumen ya quedó justo para redes.") : t("Listo, está en tus descargas.");
  } catch (e) { console.error(e); if (yo !== trabajo) return; if (nativo) { nativo.soltar(); anotar(); } $("nota-pie").textContent = t("No pude guardar el archivo. Fijate si tenés espacio libre y probá de nuevo."); } finally { nativo?.resguardar(false); b.disabled = guardando = false; $("panel").inert = false; s.textContent = antes; av(0); }
};

/* ---------- historial (sólo en la app: en el navegador no hay dónde guardar los videos) ---------- */
function cuando(id) { const f = new Date(+id), dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(+id).setHours(0, 0, 0, 0)) / 864e5); return dias < 1 ? t("Hoy, {h}", { h: f.toLocaleTimeString(nativo ? LANG : undefined, { hour: "numeric", minute: "2-digit" }) }) : dias < 2 ? t("Ayer") : f.toLocaleDateString(LANG, { day: "numeric", month: "long" }); }
const PAPELERA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>`;
let porQuitar = new Map(); const quitarYa = () => { for (const [id, t] of porQuitar) { clearTimeout(t); nativo.quitar(id); } porQuitar.clear(); };
function historial() {
  if (nativo) quitarYa(); const H = nativo ? nativo.historial() : []; $("historial").hidden = !H.length; sinVaciar(); $("lista").replaceChildren(...H.map(h => {
    const li = document.createElement("li"), nombre = h.nombre.replace(/\.[^.]+$/, ""); li.innerHTML = `${PAPELERA}<button type="button" class="abre"><span class="mini"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10v4M8 6v12M13 3v18M18 8v8M22 11v2"/></svg></span><span><strong></strong><small></small></span></button>`;
    const abre = li.querySelector(".abre"); li.querySelector("strong").textContent = nombre; li.querySelector("small").textContent = `${cuando(h.id)} · ${mmss(h.dur)} · ${h.guardado ? t("Guardado") : t("Sin guardar")}`;
    if (h.video) { const i = new Image(); i.alt = ""; i.draggable = false; i.onerror = () => i.remove(); i.src = `/trabajo/${h.id}/mini.jpg`; li.querySelector(".mini").append(i); }
    const quitar = () => { // se borra de verdad a los segundos, por si fue sin querer
      const d = document.createElement("div"), b = document.createElement("button"); d.className = "deshacer"; d.textContent = t("Borrado"); b.type = "button"; b.className = "plano"; b.textContent = t("Deshacer"); d.append(b); const antes = [...li.childNodes]; li.className = ""; li.replaceChildren(d);
      porQuitar.set(h.id, setTimeout(() => { porQuitar.delete(h.id); nativo.quitar(h.id); li.remove(); $("historial").hidden = !$("lista").children.length; }, 5000));
      b.onclick = () => { clearTimeout(porQuitar.get(h.id)); porQuitar.delete(h.id); abre.style.transform = ""; li.replaceChildren(...antes); };
    };
    let x0 = null, dx = 0, movio = false; const suelta = () => { x0 = null; dx = 0; abre.style.transform = ""; li.className = ""; };
    abre.onpointerdown = e => { if (e.button) return; x0 = e.clientX; movio = false; };
    abre.onpointermove = e => { if (x0 === null) return; dx = e.clientX - x0; if (!movio && Math.abs(dx) < 10) return; if (!movio) { movio = true; abre.setPointerCapture(e.pointerId); } li.className = dx > 0 ? "mueve derecha" : "mueve"; abre.style.transform = `translateX(${dx}px)`; };
    abre.onpointerup = e => { if (x0 === null) return; dx = e.clientX - x0; movio ||= Math.abs(dx) >= 10; const lejos = movio && Math.abs(dx) > li.clientWidth * .3; /* cuenta dónde se levanta el dedo: un teléfono lento avisa pocos movimientos */ suelta(); if (lejos) quitar(); }; abre.onpointercancel = suelta;
    abre.onclick = () => { if (movio) { movio = false; return; } quitarYa(); retomar(nativo.abrirProyecto(h.id)); }; abre.onkeydown = e => { if (e.key === "Delete") quitar(); }; return li;
  }));
}
let tVaciar = 0; function sinVaciar() { clearTimeout(tVaciar); const b = $("vaciar"); b.className = ""; b.innerHTML = PAPELERA; b.setAttribute("aria-label", t("Borrar todo el historial")); }
$("vaciar").onclick = () => { const b = $("vaciar"); if (b.className) { for (const h of nativo.historial()) nativo.quitar(h.id); historial(); return; } b.className = "seguro"; b.textContent = t("¿Borrar todo?"); b.removeAttribute("aria-label"); tVaciar = setTimeout(sinVaciar, 4000); };
async function retomar(p) {
  if (!p) return inicio(t(ERRORES.formato)); if (p.perdido) return inicio(t("Volvé a elegir el archivo. Lo que ya se limpió está guardado."), true);
  try { await son.despertar().catch(() => {}); abrir(await nativo.original(p), p); } catch (e) { console.error(e); inicio(t(ERRORES.formato), true); }
}
// Lo que está en marcha se corta sólo si se insiste.
let insiste = 0; function volver() { if (nativo && (guardando || B.dataset.paso === "proceso") && Date.now() - insiste > 3000) { insiste = Date.now(); nativo.decir(guardando ? t("Se está guardando. Tocá otra vez para cancelar") : t("Tocá otra vez para cancelar")); } else inicio(); }

/* ---------- entrada ---------- */
$("archivo").onclick = () => { son.despertar().catch(() => {}); }; $("archivo").onchange = e => abrir(e.target.files[0]); $("cancelar").onclick = () => inicio(); $("volver").onclick = () => volver();
let dentro = 0; const conArchivo = e => e.dataTransfer?.types.includes("Files");
addEventListener("dragenter", e => { if (conArchivo(e)) { dentro++; B.classList.add("arrastra"); } }); addEventListener("dragleave", () => { if (--dentro <= 0) { dentro = 0; B.classList.remove("arrastra"); } }); addEventListener("dragover", e => e.preventDefault());
addEventListener("drop", e => { e.preventDefault(); dentro = 0; B.classList.remove("arrastra"); if (!$("panel").inert) abrir(e.dataTransfer.files[0]); });
addEventListener("keydown", e => { if (B.dataset.paso !== "listo" || e.target.closest("button,summary,a,[type=checkbox],.cuanto")) return; if (e.key === " ") { e.preventDefault(); $("play").click(); } else if (e.key === "ArrowLeft") { e.preventDefault(); $("atras").click(); } });
addEventListener("beforeunload", e => { if (B.dataset.paso === "proceso" || (B.dataset.paso === "listo" && !resultado)) e.preventDefault(); });

/* ---------- pie y "Acerca de" ---------- */
function frase() { let i; do i = Math.floor(Math.random() * FRASES.length); while (i === +localStorage.frase); localStorage.frase = i; $("frase").textContent = FRASES[i]; } // nunca dos veces seguidas la misma
const acerca = $("acerca"); $("abrir-acerca").onclick = () => { acerca.showModal(); acerca.scrollTop = 0; }; $("cerrar-acerca").onclick = () => acerca.close(); acerca.onclick = e => { if (e.target === acerca) acerca.close(); };
$("version").textContent = nativo ? t("Versión {v}", { v: nativo.version() }) : ""; $("version").hidden = !nativo;
$("privacidad").textContent = nativo ? t("La app no tiene permiso para usar internet. El historial queda en tu teléfono y lo borrás cuando quieras.") : t("Tu navegador sólo descarga la página y el programa que limpia.");
if (LANG === "en") $("politica").href = "https://www.fdnk.dev/voz/privacy/";
$("licencias").ontoggle = async () => {
  const d = $("textos"); if (!$("licencias").open || d.children.length) return;
  const traer = async f => { const r = await fetch("./" + f); if (!r.ok) throw new Error(f); return r.text(); }, poner = (s, en) => { const p = document.createElement("p"); s.split(/(https:\/\/\S+)/).forEach((x, i) => { if (i % 2) { const a = document.createElement("a"); a.href = a.textContent = x; a.target = "_blank"; a.rel = "noopener"; p.append(a); } else p.append(x); }); en.append(p); };
  try { poner(await traer(LANG === "en" ? "licencias.en.txt" : "licencias.txt"), d); } catch (e) { console.error(e); d.replaceChildren(); d.textContent = t("No pude abrir las licencias."); return; }
  for (const [n, f] of [["Apache 2.0", "Apache-2.0"], ["MIT (ONNX Runtime)", "onnxruntime-MIT"], ["MPL 2.0 (Mediabunny)", "mediabunny-MPL-2.0"], ["LGPL 2.1 (FFmpeg)", "ffmpeg-LGPL-2.1"], ["OFL 1.1 (Figtree)", "figtree-OFL-1.1"]]) {
    const c = document.createElement("details"), s = document.createElement("summary"); s.textContent = n; c.append(s); d.append(c); c.ontoggle = async () => { if (!c.open || c.children.length > 1) return; try { poner(await traer(`licencias/${f}.txt`), c); } catch (e) { console.error(e); c.open = false; } };
  }
};

/* ---------- dibujo de la portada: el ruido se va y queda la voz ---------- */
let fin = 0; function muestra() {
  const n = 150, az = i => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); }, voz = Float32Array.from({ length: n }, (_, i) => { const f = Math.sin(i / n * Math.PI * 5.2 - .4); return f > .05 ? (.25 + .75 * az(i + 9)) * f * .95 : 0; }), ruido = Float32Array.from({ length: n }, (_, i) => .3 + .6 * az(i) * (.6 + .4 * Math.sin(i / 9)));
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches, t0 = performance.now(), yo = ++fin;
  const paso = t => { if (yo !== fin || B.dataset.paso !== "inicio") return; const u = quieto ? 1 : Math.max(0, Math.min(1, (t - t0 - 500) / 1600)), p = .62 * (1 - (1 - u) ** 3); dibujar($("muestra"), { voz: voz.map((v, i) => i / n < p ? v : 0), ruido: ruido.map((r, i) => i / n < p ? 0 : Math.max(r, voz[i])) }); if (u < 1) requestAnimationFrame(paso); }; requestAnimationFrame(paso);
}
addEventListener("resize", () => B.dataset.paso === "inicio" ? muestra() : pintar()); muestra(); frase();
if (import.meta.env.PROD && !nativo && "serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
if (import.meta.env.DEV) window.__voz = { son, medio: () => medio, resultado: () => resultado };

/* ---------- app de Android ---------- */
if (nativo) {
  console.info("Idioma:", LANG); const recibir = window.__compartido = async () => { try { const f = await nativo.compartido(); if (!f) return false; acerca.close(); if (B.dataset.paso !== "inicio") inicio("", true); abrir(f); return true; } catch (e) { console.error(e); inicio(t(ERRORES.formato), true); return true; } };
  (async () => {
    if (await recibir()) return; const p = nativo.proyecto(); if (!p || (p.guardado && !nativo.repetida())) { nativo.dejar(); return historial(); }
    retomar(p);
  })();
  window.__oculta = () => { if (son.suena) pausar(); if (porAnotar) anotar(); };
  window.__atras = () => { if (acerca.open) { acerca.close(); return true; } if (cascos.open) { cascos.close(); return true; } if (B.dataset.paso === "inicio") return false; volver(); return true; };
}
