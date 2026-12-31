// Puente con la app de Android. En el navegador `nativo` es null y todo sigue como siempre.
const N = window.VozNativa, TROZO = 3 * 2 ** 20;
const texto = b => new Promise((si, no) => { const r = new FileReader(); r.onload = () => si(r.result.slice(r.result.indexOf(",") + 1)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
async function mandar(blob, alAvanzar = () => {}) { for (let o = 0; o < blob.size; o += TROZO) { N.trozo(await texto(blob.slice(o, o + TROZO))); alAvanzar(Math.min(1, (o + TROZO) / blob.size)); } }

const ficha = t => t ? JSON.parse(t) : null;
const traer = async n => { const r = await fetch(`/trabajo/${n}?${Date.now()}`); if (!r.ok) throw new Error(n); return new Float32Array(await r.arrayBuffer()); };
const video = async (nombre, tipo) => new File([await (await fetch("/compartido/video?" + Date.now())).blob()], nombre, { type: tipo });

// Se comporta como el Worker de la versión web, pero la limpieza la hace el teléfono.
export class ObreroNativo {
  constructor() { this.vivo = true; window.__nativo = m => this.vivo && this.llega(m); }
  async postMessage({ tipo, audio, seguir, ficha }) {
    if (tipo !== "limpiar") return; try {
      if (audio.length > 48000 * 60) N.pedirAvisos(); if (!seguir) { N.abrirAudio(); await mandar(new Blob([audio])); if (!this.vivo) return; N.cerrar(); } N.anotar(JSON.stringify(ficha)); N.limpiar();
    } catch (e) { this.vivo && this.onmessage({ data: { tipo: "error", mensaje: String(e) } }); }
  }
  async llega(m) {
    if (m.tipo === "hecho") try { m.audio = await traer("limpio.f32"); } catch (e) { m = { tipo: "error", mensaje: String(e) }; }
    if (this.vivo) this.onmessage({ data: m });
  }
  terminate() { this.vivo = false; N.cancelar(); }
}
export const nativo = N ? {
  // El video se escribe directo en la galería, de a trozos.
  salida(nombre, tipo) { N.abrirSalida(nombre, tipo); return new WritableStream({ async write({ data, position }) { N.trozoEn(position, await texto(new Blob([data]))); } }); },
  cerrar: () => N.cerrar(), soltar: () => N.soltar(), resguardar: si => N.resguardar(si), avisarGuardado: v => N.avisarGuardado(v),
  // Lo que queda anotado en el teléfono para retomar si Android cierra la app.
  proyecto: () => ficha(N.proyecto()), buscar: (nombre, tam) => ficha(N.buscar(nombre, tam)), abrirProyecto: id => ficha(N.abrirProyecto(id)), historial: () => JSON.parse(N.historial()), quitar: id => N.quitar(id), anotar: o => N.anotar(JSON.stringify(o)), dejar: () => N.dejar(), repetida: () => N.repetida(), traer,
  original(p) { N.usarProyecto(p.uri); return video(p.nombre, p.tipo); },
  compartir: (uri, tipo) => N.compartir(uri, tipo), decir: t => N.decir(t), version: () => N.version(), auriculares: () => N.auriculares(),
  async compartido() { const t = N.compartido(); if (!t) return null; const { nombre, tipo } = JSON.parse(t); return video(nombre, tipo); }
} : null;
