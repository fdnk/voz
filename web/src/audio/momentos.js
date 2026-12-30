// Elige los tramos donde más se nota cada ajuste y calcula qué le hace, para mostrarlo.
import { FC, AJUSTES, clamp } from "./voz.js";
const PASO = .02, BAJA = new Set(["caja", "retumbe", "brillo", "s"]);
export const zona = (id, M) => { const [a, b] = { caja: [M.fCaja / 1.5, M.fCaja * 1.5], retumbe: [0, 200], cuerpo: [150, 260], claridad: [2000, 4500], brillo: [5000, 2e4], s: [5000, 2e4], nivel: [0, 2e4] }[id]; return FC.map((f, i) => f >= a && f <= b ? i : -1).filter(i => i >= 0); };
const dB = x => 10 * Math.log10(x + 1e-12);
export function energia(A, id, i, W) { const n = FC.length, { E } = A.marco; let e = 0; for (const b of zona(id, A.M)) e += E[i * n + b] * (W ? W[b] : 1); return dB(e); }
export function momentos(A, id) {
  const { F, niv, techo } = A.marco, D = A.segundos, largo = Math.round((id === "nivel" ? 4 : 2.6) / PASO); if (F < largo * 1.4) return [[0, Math.floor(D / PASO) * PASO]];
  // puntaje de cada instante: cuánto trabaja ahí el ajuste
  const voz = i => niv[i] > techo - 25, p = new Float32Array(F), v = new Uint8Array(F);
  for (let i = 0; i < F; i++) { if (!(v[i] = voz(i))) continue; p[i] = id === "s" ? A.cs[i] : id === "nivel" ? Math.abs(A.ndb[i]) : (BAJA.has(id) ? 1 : -1) * (energia(A, id, i) - niv[i]) + 40; }
  const C = []; for (let i = 0; i + largo <= F; i += 5) { let s = 0, n = 0; for (let j = i; j < i + largo; j++) { s += p[j]; n += v[j]; } if (n > largo * .45) C.push([i, id === "s" ? s : s / n]); }
  C.sort((a, b) => b[1] - a[1]); const L = [], sep = Math.max(largo * 1.2, Math.min(F / 6, 400)); for (const [i] of C) { if (L.every(j => Math.abs(i - j) >= sep)) L.push(i); if (L.length === 3) break; }
  // los bordes caen en la pausa más cercana, para no cortar palabras
  const pausa = c => { let m = clamp(c, 0, F - 1); for (let j = Math.max(0, c - 20); j <= Math.min(F - 1, c + 20); j++) if (niv[j] < niv[m]) m = j; return m; };
  return L.map(i => [pausa(i) * PASO + PASO, Math.min(Math.floor(D / PASO) * PASO, pausa(i + largo) * PASO + PASO)]);
}
export function dibujarAjuste(cv, son, id, [a, b]) {
  const k = Math.min(3, devicePixelRatio || 1), W = Math.round(cv.clientWidth * k), H = Math.round(cv.clientHeight * k); if (!W || !H) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const col = n => getComputedStyle(cv).getPropertyValue(n), A = son.A, i0 = Math.round(a / PASO), n = Math.max(1, Math.round((b - a) / PASO)), m = Math.min(n, Math.floor(W / (5 * k))), an = 3 * k, paso = W / m, g = cv.getContext("2d"), antes = new Float32Array(m).fill(-99), luego = new Float32Array(m).fill(-99), W1 = id === "nivel" ? null : son.respuesta(id, son.dB(id));
  for (let j = 0; j < n; j++) { const i = Math.min(A.marco.F - 1, i0 + j), q = Math.min(m - 1, Math.floor(j * m / n)), e = energia(A, id, i), d = id === "nivel" ? 20 * Math.log10(1 + son.val(id) * A.nv[i]) : id === "s" ? energia(A, id, i, W1.map(w => w ** A.cs[i])) - e : energia(A, id, i, W1) - e; if (e > antes[q]) antes[q] = e; if (e + d > luego[q]) luego[q] = e + d; }
  const alto = Math.max(...antes) + (BAJA.has(id) ? 0 : id === "nivel" ? 6 : AJUSTES[id].max), rango = 26, h = v => Math.max(an, clamp((v - alto + rango) / rango, 0, 1) * H); g.clearRect(0, 0, W, H);
  const lote = (f, c) => { g.fillStyle = c; g.beginPath(); for (let q = 0; q < m; q++) { const y = f(q); if (y) g.roundRect(q * paso, H - y, an, y, an / 2); } g.fill(); };
  lote(q => luego[q] < antes[q] - .1 && h(antes[q]), col("--ruido")); lote(q => luego[q] > antes[q] + .1 && h(luego[q]), col("--texto")); lote(q => h(Math.min(antes[q], luego[q])), col("--voz"));
  if (son.tramo && son.suena) { g.fillStyle = col("--texto"); g.fillRect(clamp((son.pos() - a) / (b - a), 0, 1) * (W - 2 * k), 0, 2 * k, H); }
}
