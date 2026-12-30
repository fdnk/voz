// Diagnóstico de voz. Funciones puras: sirven en el navegador, en Node y como base para portar a Android.
const SR = 48000;
// Bandas de tercio de octava y espectro promedio del habla (Byrne et al., 1994, valores aproximados).
const FC = [80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000];
const REF = [43.5, 54.4, 57.7, 56.8, 60.2, 60.3, 59, 62.1, 62.1, 60.5, 56.8, 53.7, 53, 52, 48.7, 48.1, 46.8, 45.6, 44.5, 44.3, 43.7, 43.4];
const db = x => 10 * Math.log10(x + 1e-12);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const media = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const pct = (a, p) => { if (!a.length) return -120; const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

function fftPot(n) { // devuelve función: trozo de audio -> potencia por bin
  const w = new Float64Array(n), cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint32Array(n), bits = Math.log2(n);
  for (let i = 0; i < n; i++) { w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = -Math.sin(2 * Math.PI * i / n); }
  const re = new Float64Array(n), im = new Float64Array(n), out = new Float64Array(n / 2);
  return (x, o) => {
    for (let i = 0; i < n; i++) { re[rev[i]] = (x[o + i] || 0) * w[i]; im[i] = 0; }
    for (let s = 2; s <= n; s *= 2) { const h = s / 2, st = n / s; for (let i = 0; i < n; i += s) for (let j = 0, k = 0; j < h; j++, k += st) { const a = i + j, b = a + h, tr = re[b] * cos[k] - im[b] * sin[k], ti = re[b] * sin[k] + im[b] * cos[k]; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; } }
    for (let i = 0; i < n / 2; i++) out[i] = (re[i] * re[i] + im[i] * im[i]) / (n * n);
    return out;
  };
}

function lufs(x) { // BS.1770 mono a 48 kHz
  const f = (x, b0, b1, b2, a1, a2) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  const y = f(f(x, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585), 1, -2, 1, -1.99004745483398, 0.99007225036621);
  const B = 19200, H = 4800, e = []; for (let i = 0; i + B <= y.length; i += H) { let s = 0; for (let j = i; j < i + B; j++) s += y[j] * y[j]; e.push(s / B); }
  const L = z => -0.691 + db(z), a = e.filter(z => L(z) > -70); if (!a.length) return -70;
  const g = L(media(a)) - 10; return L(media(a.filter(z => L(z) > g)));
}

function tono(x) { // tono de la voz (Hz), mediana por autocorrelación sobre señal reducida a 8 kHz
  const d = 6, n = 400, out = []; const y = new Float32Array(Math.floor(Math.min(x.length, SR * 90) / d));
  for (let i = 0; i < y.length; i++) { let s = 0; for (let j = 0; j < d; j++) s += x[i * d + j]; y[i] = s / d; }
  for (let o = 0; o + n + 130 < y.length; o += 400) { let e0 = 0; for (let i = 0; i < n; i++) e0 += y[o + i] ** 2; if (e0 / n < 1e-4) continue;
    const r = []; for (let l = 0; l <= 125; l++) { let s = 0, e = 0; for (let i = 0; i < n; i++) { s += y[o + i] * y[o + i + l]; e += y[o + i + l] ** 2; } r.push(s / Math.sqrt(e0 * e + 1e-12)); }
    let m = 0; for (let l = 22; l <= 123; l++) if (r[l] >= r[l - 1] && r[l] >= r[l + 1]) m = Math.max(m, r[l]); if (m < 0.6) continue;
    for (let l = 22; l <= 123; l++) if (r[l] >= r[l - 1] && r[l] >= r[l + 1] && r[l] > 0.88 * m) { out.push(8000 / l); break; } }
  return out.length > 5 ? pct(out, 0.5) : 0;
}

function saturacion(x) { // mesetas de 3 o más muestras pegadas al pico: por segundo de audio
  let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); if (p < 0.1) return 0; let c = 0, r = 0;
  for (let i = 1; i < x.length; i++) { if (Math.abs(x[i]) > 0.985 * p && Math.abs(x[i] - x[i - 1]) < 1e-3 * p) { if (++r === 2) c++; } else r = 0; } return c / (x.length / SR);
}

function analizar(x, original) {
  const N = 2048, H = 960, F = Math.max(1, Math.floor((x.length - N) / H) + 1), pot = fftPot(N), nb = FC.length, hz = SR / N;
  const E = new Float32Array(F * nb), niv = new Float32Array(F), sib = new Float32Array(F), med = new Float32Array(F);
  // reparto fraccionario de bins en bandas, para que las bandas graves (angostas) no queden vacías
  const rep = FC.map(c => { const a = c / 2 ** (1 / 6), b = c * 2 ** (1 / 6), r = []; for (let k = Math.floor(a / hz); k <= Math.ceil(b / hz); k++) { const w = Math.min(b, (k + .5) * hz) - Math.max(a, (k - .5) * hz); if (w > 0) r.push([k, w / hz]); } return r; });
  const kb = f => Math.round(f / hz), b1 = kb(300), b2 = kb(3000), s1 = kb(4500), s2 = kb(10000), fino = new Float64Array(N / 2), finoS = new Float64Array(N / 2);
  for (let t = 0; t < F; t++) { const p = pot(x, t * H); let tot = 0, m = 0, s = 0; for (let b = 0; b < nb; b++) { let e = 0; for (const [k, w] of rep[b]) e += p[k] * w; E[t * nb + b] = e; tot += e; }
    for (let k = b1; k < b2; k++) m += p[k]; for (let k = s1; k < s2; k++) s += p[k]; niv[t] = db(tot); med[t] = db(m); sib[t] = db(s); }
  const techo = pct(niv, 0.95), voz = i => niv[i] > techo - 25, V = []; for (let i = 0; i < F; i++) if (voz(i)) V.push(i);
  const nivelMed = pct(V.map(i => med[i]), 0.5);
  // S: la zona aguda domina sobre los medios
  const S = V.filter(i => sib[i] > med[i] + 3), sFuerte = S.length > 5 ? pct(S.map(i => sib[i]), 0.75) - nivelMed : -30;
  for (const i of S.slice(0, 1500)) { const p = pot(x, i * H); for (let k = s1; k < s2; k++) finoS[k] += p[k]; }
  let kS = kb(6500), mS = 0; for (let k = s1 + 8; k < s2 - 8; k++) { let q = 0; for (let j = -8; j <= 8; j++) q += finoS[k + j]; if (q > mS) { mS = q; kS = k; } }
  const lt = FC.map((_, b) => { let s = 0; for (const i of V) s += E[i * nb + b]; return db(s / (V.length || 1)); });
  let d = lt.map((v, b) => v - REF[b]); const c = media(d.filter((_, b) => FC[b] >= 200 && FC[b] <= 4000)); d = d.map(v => v - c);
  const zona = (a, b) => media(d.filter((_, i) => FC[i] >= a && FC[i] <= b)), f0 = tono(x), g0 = f0 > 170 ? 200 : 160;
  let fCaja = 400, mc = -99; for (const f of [250, 315, 400, 500, 630]) { const v = d[FC.indexOf(f)]; if (v > mc) { mc = v; fCaja = f; } }
  // volumen por tramos de 3 s con voz
  const ven = 150, fr = []; for (let i = 0; i + ven <= F; i += 50) { let s = 0, n = 0; for (let j = i; j < i + ven; j++) if (voz(j)) { s += 10 ** (med[j] / 10); n++; } if (n > ven * .4) fr.push([i + 1, db(s / n)]); }
  const disp = fr.length > 3 ? pct(fr.map(v => v[1]), 0.9) - pct(fr.map(v => v[1]), 0.1) : 0;
  const M = {
    caja: zona(250, 500) - zona(630, 2000), opaco: zona(250, 1000) - zona(2000, 4000), agudo: zona(2500, 8000) - zona(g0, 400),
    retumbe: zona(80, 160) - zona(250, 1000), s: sFuerte, desparejo: disp, lufs: lufs(x), f0, fCaja, fS: clamp(kS * hz, 5000, 9000), saturacion: saturacion(original || x), d
  };
  const peorS = S.length ? S.reduce((a, i) => sib[i] > sib[a] ? i : a, S[0]) * H / SR : null, peorN = fr.length ? fr.reduce((a, v) => v[1] < a[1] ? v : a)[0] * H / SR : null;
  return { M, diag: diagnosticar(M, peorS, peorN), marco: { F, H, E, niv, sib, med, V, nivelMed, techo }, segundos: x.length / SR };
}

// umbral = desde dónde avisar; cada ajuste va de 0 a "max" dB (o 0 a 1) y sugiere sólo parte de la diferencia
const AJUSTES = {
  caja: { max: 12, umbral: 3 }, claridad: { max: 10, umbral: 4 }, cuerpo: { max: 10, umbral: 5.5 }, brillo: { max: 12, umbral: 5.5 },
  retumbe: { max: 15, umbral: 0 }, s: { max: 18, umbral: 0 }, nivel: { max: 1, umbral: 7 }
};
function diagnosticar(M, peorS, peorN) {
  const L = [], pon = (id, x, rec, t) => { const u = AJUSTES[id].umbral; if (x > u) L.push({ id, exceso: x - u, grado: x - u < 2.5 ? "leve" : x - u < 6 ? "notorio" : "fuerte", rec, t }); };
  pon("caja", M.caja, clamp(M.caja * 1.1, 3, 7)); pon("claridad", M.opaco, clamp(M.opaco * .8, 3, 6));
  // si el exceso de agudos viene sólo de las S, no hace falta tocar el tono general
  if (!(M.s > AJUSTES.s.umbral && M.opaco > -3)) { pon("cuerpo", M.agudo, clamp(M.agudo * .4, 2, 4)); pon("brillo", M.agudo, clamp(M.agudo * .6, 3, 6)); }
  pon("retumbe", M.retumbe, clamp(M.retumbe * .6 + 2, 2, 6)); pon("s", M.s, clamp(M.s - AJUSTES.s.umbral + 5, 5, 11), peorS); pon("nivel", M.desparejo, .7, peorN);
  return L.sort((a, b) => b.exceso - a.exceso);
}

// Curvas en el tiempo (un valor cada 20 ms): cuánto molesta cada S y cuánto falta para emparejar el volumen
function curvas(A) {
  const { F, sib, med, niv, nivelMed, techo } = A.marco, s = new Float32Array(F), g = new Float32Array(F);
  for (let i = 0; i < F; i++) s[i] = sib[i] > med[i] ? clamp((sib[i] - (nivelMed - 6)) / 9, 0, 1) : 0;
  const s2 = s.map((_, i) => Math.max(s[i], .6 * (s[i - 1] || 0), .8 * (s[i + 1] || 0)));
  const obj = A.marco.V.length ? 10 ** (nivelMed / 10) : 0; let val = 0;
  for (let i = 0; i < F; i += 5) { let e = 0, w = 0; for (let j = Math.max(0, i - 100); j < Math.min(F, i + 100); j++) if (niv[j] > techo - 25) { const k = 1 - Math.abs(i - j) / 100; e += k * 10 ** (med[j] / 10); w += k; }
    if (w > 8) val = clamp(db(obj) + 3 - db(e / w), -6, 6); for (let j = i; j < Math.min(F, i + 5); j++) g[j] = val; }
  return { s: s2, nivel: g.map((_, i) => { let a = 0, n = 0; for (let j = Math.max(0, i - 15); j < Math.min(F, i + 15); j++) { a += g[j]; n++; } return a / n; }) };
}

function limitar(x, techoDb) { // limitador con anticipación de 5 ms
  const c = 10 ** (techoDb / 20), n = x.length, W = 240, g = new Float32Array(n).fill(1); for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > c) g[i] = c / a; }
  const m = new Float32Array(n), q = new Int32Array(n); let h = 0, t = 0; // mínimo en ventana [i-W, i+W]
  for (let i = 0, j = 0; i < n; i++) { while (j < n && j <= i + W) { while (t > h && g[q[t - 1]] >= g[j]) t--; q[t++] = j++; } while (q[h] < i - W) h++; m[i] = g[q[h]]; }
  const y = new Float32Array(n); let s = 0; const at = k => m[clamp(k, 0, n - 1)]; for (let k = -W; k <= W; k++) s += at(k); let r = 1;
  for (let i = 0; i < n; i++) { const p = s / (2 * W + 1); r = p < r ? p : r + (p - r) * 0.0005; y[i] = x[i] * r; s += at(i + W + 1) - at(i - W); } return y;
}
function masterizar(x, objetivo = -14, techo = -1.5) { // sube al volumen final y controla picos
  let g = objetivo - lufs(x), y; for (let k = 0; k < 4; k++) { const f = 10 ** (g / 20); y = limitar(x.map(v => v * f), techo); const e = objetivo - lufs(y); if (Math.abs(e) < .1) break; g += e; } return y;
}
export { SR, FC, REF, AJUSTES, analizar, curvas, lufs, masterizar, limitar, clamp };
