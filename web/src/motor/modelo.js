import MODELOS from "./modelos.json";
// Único lugar que dice de dónde sale el modelo. Si se muda de servidor, se cambia acá.
const ORIGEN = import.meta.env.VITE_MODELO || new URL(import.meta.env.DEV ? "/modelo/" : "../modelo/", self.location.href).href /* publicado, este código vive en assets/ */;
const CAJA = "modelo-v1";
const huella = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(v => v.toString(16).padStart(2, "0")).join("");

async function bajar(url, alRecibir) {
  const r = await fetch(url); if (!r.ok) throw new Error("HTTP " + r.status);
  const L = r.body.getReader(), P = []; let n = 0; for (;;) { const { done, value } = await L.read(); if (done) break; P.push(value); n += value.length; alRecibir(n); }
  const b = new Uint8Array(n); let o = 0; for (const p of P) { b.set(p, o); o += p.length; } return b;
}
// Baja sólo las partes que falten, verifica cada una y las guarda para la próxima vez.
export async function obtenerModelo(cual, alAvanzar = () => {}) {
  const { bytes, partes } = MODELOS[cual], B = new Uint8Array(bytes); let caja = null; try { caja = await caches.open(CAJA); } catch { }
  let o = 0;
  for (const p of partes) {
    const clave = new URL(p.sha256, ORIGEN).href, ini = o; let b = null;
    const g = await caja?.match(clave); if (g) { b = new Uint8Array(await g.arrayBuffer()); if (b.length !== p.bytes) b = null; }
    if (!b) {
      for (let intento = 1; ; intento++) try {
        b = await bajar(new URL(p.archivo, ORIGEN), n => alAvanzar((ini + n) / bytes));
        if (b.length !== p.bytes || await huella(b) !== p.sha256) throw new Error("parte dañada"); break;
      } catch (e) { if (intento === 3) throw new Error("descarga: " + e.message); await new Promise(s => setTimeout(s, 1500 * intento)); }
      try { await caja?.put(clave, new Response(b)); } catch { /* sin espacio: se usa igual, sin guardar */ }
    }
    B.set(b, o); o += p.bytes; alAvanzar(o / bytes);
  }
  return B;
}
