// Dibuja la onda: gris lo que se grabó, en color lo que quedó de voz.
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n);
export const picos = (x, n) => { const p = new Float32Array(n), w = x.length / n; for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = Math.floor(i * w); j < (i + 1) * w; j += 3) { s += x[j] * x[j]; c++; } p[i] = Math.sqrt(s / (c || 1)); } return p; };
export function dibujar(cv, { ruido, voz, pos = 1, original = false, tramo = null }) {
  const k = Math.min(3, devicePixelRatio || 1), W = Math.round(cv.clientWidth * k), H = Math.round(cv.clientHeight * k); if (!W || !H) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext("2d"), n = Math.min(ruido.length, Math.floor(W / (5 * k))), a = 3 * k, paso = W / n; g.clearRect(0, 0, W, H);
  const lote = (p, color, r) => { g.fillStyle = color; for (const parte of [0, 1]) { g.globalAlpha = parte ? .38 : 1; g.beginPath(); for (let i = 0; i < n; i++) { if ((tramo ? (i + 1) / n <= tramo[0] || i / n >= tramo[1] : i / n >= pos) !== !!parte) continue; const j0 = Math.floor(i * p.length / n), j1 = Math.max(j0 + 1, Math.floor((i + 1) * p.length / n)); let v = 0; for (let j = j0; j < j1; j++) v = Math.max(v, p[j]); if (!v && r) continue; const h = Math.max(a, Math.min(1, v) * H); g.roundRect(i * paso, (H - h) / 2, a, h, a / 2); } g.fill(); } g.globalAlpha = 1; };
  lote(ruido, css(original ? "--texto" : "--ruido")); if (!original) lote(voz, css("--voz"), true);
}
