import { Senal, SR, factorNivel } from "./senal.js";
export const TRAMO = 4 * SR, PASO = 3 * SR, BORDE = SR / 2;

// Limpia audio mono a 48 kHz. `inferir(rasgos, T)` devuelve la máscara; así el mismo código sirve con motor web o nativo.
// `desde`/`salida` permiten retomar un trabajo interrumpido.
export async function limpiar(x, inferir, { alAvanzar, cancelado, senal = new Senal(), salida = new Float32Array(x.length), desde = 0 } = {}) {
  const g = factorNivel(x), n = Math.max(1, Math.ceil((x.length - TRAMO) / PASO) + 1), seg = new Float32Array(TRAMO);
  for (let i = desde; i < n; i++) {
    if (cancelado?.()) return null;
    // el último tramo se corre hacia atrás para trabajar sólo con audio real
    const ultimo = i === n - 1, o = ultimo ? Math.max(0, x.length - TRAMO) : i * PASO; seg.fill(0); seg.set(x.subarray(o, Math.min(x.length, o + TRAMO))); for (let j = 0; j < TRAMO; j++) seg[j] *= g * 32768;
    const r = senal.rasgos(seg), y = senal.aplicar(seg, await inferir(r.datos, r.T));
    const a = i ? i * PASO + BORDE - o : 0, b = ultimo ? TRAMO : TRAMO - BORDE;
    for (let j = a; j < b && o + j < x.length; j++) salida[o + j] = y[j] / (g * 32768);
    alAvanzar?.((i + 1) / n, salida.subarray(o + a, Math.min(x.length, o + b)), o + a);
  }
  return salida;
}
