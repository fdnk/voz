// Puente con la app de Android. En el navegador `nativo` es null y todo sigue como siempre.
const N = window.VozNativa, TROZO = 3 * 2 ** 20;
const texto = b => new Promise((si, no) => { const r = new FileReader(); r.onload = () => si(r.result.slice(r.result.indexOf(",") + 1)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
async function mandar(blob, alAvanzar = () => {}) { for (let o = 0; o < blob.size; o += TROZO) { N.trozo(await texto(blob.slice(o, o + TROZO))); alAvanzar(Math.min(1, (o + TROZO) / blob.size)); } }

// Se comporta como el Worker de la versión web, pero la limpieza la hace el teléfono.
export class ObreroNativo {
  constructor() { this.vivo = true; window.__nativo = m => this.vivo && this.llega(m); }
  async postMessage({ tipo, audio }) {
    if (tipo !== "limpiar") return; try {
      if (audio.length > 48000 * 60) N.pedirAvisos(); N.abrirAudio(); await mandar(new Blob([audio])); if (!this.vivo) return; N.cerrar(); N.limpiar();
    } catch (e) { this.vivo && this.onmessage({ data: { tipo: "error", mensaje: String(e) } }); }
  }
  async llega(m) {
    if (m.tipo === "hecho") try { m.audio = new Float32Array(await (await fetch("/trabajo/limpio.f32?" + Date.now())).arrayBuffer()); } catch (e) { m = { tipo: "error", mensaje: String(e) }; }
    if (this.vivo) this.onmessage({ data: m });
  }
  terminate() { this.vivo = false; N.cancelar(); }
}
export const nativo = N ? {
  async guardar({ blob, nombre }, alAvanzar) { try { N.abrirSalida(nombre, blob.type); await mandar(blob, alAvanzar); return N.cerrar(); } catch (e) { N.soltar(); throw e; } },
  compartir: (uri, tipo) => N.compartir(uri, tipo), decir: t => N.decir(t), auriculares: () => N.auriculares(),
  async compartido() { const t = N.compartido(); if (!t) return null; const { nombre, tipo } = JSON.parse(t); return new File([await (await fetch("/compartido/video?" + Date.now())).blob()], nombre, { type: tipo }); }
} : null;
