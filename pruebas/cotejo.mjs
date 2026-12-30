// Genera un audio de prueba sin voces reales y lo pasa por el motor web con una máscara de prueba. Lo usa android/.../Cotejo.java
import fs from "node:fs"; import { limpiar } from "../web/src/motor/limpiar.js"; import { BINS } from "../web/src/motor/senal.js";
const D = process.argv[2], n = 48000 * 31 + 1234, x = new Float32Array(n); let s = 7; const r = () => { s = Math.imul(s, 1103515245) + 12345 | 0; return s / 2 ** 31; };
for (let i = 0; i < n; i++) { const t = i / 48000, a = Math.max(0, Math.sin(t * 5)); for (let h = 1; h < 9; h++) x[i] += .06 / h * a * Math.sin(2 * Math.PI * 130 * h * t + Math.sin(t * 3)); x[i] += .004 * r(); }
const y = await limpiar(x, async (d, T) => { const m = new Float32Array(T * BINS); for (let t = 0; t < T; t++) for (let k = 0; k < BINS; k++) { const b = Math.floor(k * 60 / 961); m[t * BINS + k] = 1 / (1 + Math.exp(-(d[t * 180 + b] - 10) / 3 - d[t * 180 + 60 + b])); } return m; });
fs.writeFileSync(D + "/x.f32", new Uint8Array(x.buffer)); fs.writeFileSync(D + "/web.f32", new Uint8Array(y.buffer));
