// Compara órdenes de filtros: cuánto quedan las S respecto del volumen general de la voz.
import fs from "node:fs"; import * as Voz from "../web/src/audio/voz.js"; const { SR, clamp } = Voz;
const leer = f => { const b = fs.readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const coef = (t, f, g, Q = 1) => { const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), A = 10 ** (g / 40); let b;
  if (t === "hp") { const a = s / 2 / 10 ** (Q / 20); b = [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + a, -2 * c, 1 - a]; } else if (t === "pk") { const a = s / 2 / Q; b = [1 + a * A, -2 * c, 1 - a * A, 1 + a / A, -2 * c, 1 - a / A]; }
  else { const a = s / 2 * Math.SQRT2, q = 2 * Math.sqrt(A) * a, k = t === "ls" ? 1 : -1; b = [A * (A + 1 - k * (A - 1) * c + q), k * 2 * A * (A - 1 - k * (A + 1) * c), A * (A + 1 - k * (A - 1) * c - q), A + 1 + k * (A - 1) * c + q, -k * 2 * (A - 1 + k * (A + 1) * c), A + 1 + k * (A - 1) * c - q]; } return b.map(v => v / b[3]); };
const bi = (x, t, f, g, Q) => { const fijo = typeof g === "number", y = new Float32Array(x.length); let c = coef(t, f, fijo ? g : 0, Q), x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { if (!fijo && i % 64 === 0) c = coef(t, f, g(i), Q); const v = c[0] * x[i] + c[1] * x1 + c[2] * x2 - c[4] * y1 - c[5] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
const x0 = leer(process.argv[2] || "moss120.f32");
function caso(nombre, x) {
  const A = Voz.analizar(x), M = A.M, cv = Voz.curvas(A); console.log(`\n== ${nombre}`, A.diag.map(d => d.id + ":" + d.rec.toFixed(1)).join(" "), "fCaja", M.fCaja, "fS", M.fS | 0, "S", M.s.toFixed(1));
  const at = a => i => { const q = Math.max(0, (i / SR - .0213) / .02), j = Math.min(a.length - 1, q | 0), n = Math.min(a.length - 1, j + 1); return a[j] + (a[n] - a[j]) * (q - (q | 0)); };
  const es = [...cv.s.keys()].filter(i => cv.s[i] > .5), L0 = M.lufs;
  const medir = y => { const B = Voz.analizar(y), k = 10 ** 0; const d = B.M.lufs; return es.reduce((a, i) => a + 10 ** ((B.marco.sib[i] - d) / 10), 0) / es.length; };
  const s = (v, c = cv.s) => y => { const f = at(c); return bi(y, "pk", M.fS, i => -v * f(i), .9); }, caja = v => y => bi(y, "pk", M.fCaja, -v, 1), nivel = y => { const f = at(cv.nivel); return y.map((q, i) => q * 10 ** (f(i) * .7 / 20)); }, clar = y => bi(y, "pk", 3000, 5, .8), cuerpo = y => bi(y, "pk", 190, 3, .7);
  // detector que escucha lo que sale del resto de la cadena
  const dinam = v => y => { const B = Voz.analizar(y), o = Voz.curvas(B); return s(v, o.s)(y); };
  const base = medir(x), R = (n, ...F) => { let y = x; for (const f of F) y = f(y); console.log(n.padEnd(46), (10 * Math.log10(medir(y) / base)).toFixed(2).padStart(6), "dB"); };
  R("solo S 8", s(8)); R("solo S 12", s(12)); R("solo caja 7", caja(7)); R("caja 7 -> S 8 (actual)", caja(7), s(8)); R("S 8 -> caja 7", s(8), caja(7)); R("caja -> S con detector al final", caja(7), dinam(8)); R("solo claridad 5", clar); R("caja+claridad+nivel -> S (actual, S antes de nivel)", caja(7), clar, s(8), nivel); R("caja+claridad+nivel -> S al final", caja(7), clar, nivel, s(8)); R("S -> caja+claridad+nivel", s(8), caja(7), clar, nivel); R("caja+claridad+nivel -> S detector al final", caja(7), clar, nivel, dinam(8));
}
caso("voz de prueba", x0); caso("voz con caja y S fuertes", bi(bi(x0, "pk", 400, 7, 1), "pk", 7000, 7, .9));
