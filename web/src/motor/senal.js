// Procesamiento de señal que rodea a MossFormer2 (equivale a clearvoice 0.1.2: fbank de Kaldi, STFT e ISTFT).
export const SR = 48000, VENTANA = 1920, SALTO = 384, BINS = VENTANA / 2 + 1, MEL = 60;

// FFT compleja de radix mixto (2, 3, 4, 5), algoritmo de Stockham
export function crearFFT(n) {
  const fac = []; let r = n; for (const p of [4, 2, 3, 5]) while (r % p === 0) { fac.push(p); r /= p; }
  if (r !== 1) throw new Error("tamaño de FFT no soportado");
  const cos = new Float64Array(n), sin = new Float64Array(n);
  for (let i = 0; i < n; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = -Math.sin(2 * Math.PI * i / n); }
  let ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n);
  const tr = new Float64Array(5), ti = new Float64Array(5);
  return (re, im) => {
    ar.set(re); ai.set(im); let l = n, m = 1;
    for (const p of fac) {
      l /= p; const paso = n / p;
      for (let j = 0; j < l; j++) for (let k = 0; k < m; k++) {
        for (let q = 0; q < p; q++) { const a = k + m * (j + q * l); tr[q] = ar[a]; ti[q] = ai[a]; }
        for (let u = 0; u < p; u++) {
          let sr = tr[0], si = ti[0];
          for (let q = 1; q < p; q++) { const w = (q * u * paso) % n, c = cos[w], s = sin[w]; sr += tr[q] * c - ti[q] * s; si += tr[q] * s + ti[q] * c; }
          const w = (j * u * m) % n, c = cos[w], s = sin[w], b = k + m * (u + p * j);
          br[b] = sr * c - si * s; bi[b] = sr * s + si * c;
        }
      }
      m *= p; let x = ar; ar = br; br = x; x = ai; ai = bi; bi = x;
    }
    re.set(ar); im.set(ai);
  };
}

const hamming = Float64Array.from({ length: VENTANA }, (_, i) => .54 - .46 * Math.cos(2 * Math.PI * i / (VENTANA - 1)));
export const cuadros = n => 1 + Math.floor((n - VENTANA) / SALTO);

function bancoMel() {
  const mel = f => 1127 * Math.log(1 + f / 700), a = mel(20), d = (mel(SR / 2) - a) / (MEL + 1), B = [];
  for (let b = 0; b < MEL; b++) { const L = a + b * d, C = L + d, R = C + d, p = []; for (let k = 0; k < 1024; k++) { const m = mel(k * SR / 2048), w = Math.min((m - L) / (C - L), (R - m) / (R - C)); if (w > 0) p.push([k, w]); } B.push(p); }
  return B;
}

export class Senal {
  constructor({ dither = 1 } = {}) { this.f2048 = crearFFT(2048); this.f1920 = crearFFT(1920); this.mel = bancoMel(); this.dither = dither; this.semilla = 1; }
  azar() { // ruido gaussiano reproducible: el modelo se entrenó con este "dither" y lo necesita en silencios digitales
    const u = () => { let t = this.semilla += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    return Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
  }
  // audio en escala de 16 bits -> [T, 180]: 60 bandas mel + primera y segunda derivada
  rasgos(x) {
    const T = cuadros(x.length), D = MEL * 3, F = new Float32Array(T * D), re = new Float64Array(2048), im = new Float64Array(2048), fr = new Float64Array(VENTANA);
    for (let t = 0; t < T; t += 2) { // dos cuadros reales por FFT compleja
      const par = t + 1 < T;
      re.fill(0); im.fill(0);
      for (let q = 0; q < (par ? 2 : 1); q++) {
        const o = (t + q) * SALTO, z = q ? im : re; let s = 0;
        for (let i = 0; i < VENTANA; i++) { fr[i] = x[o + i] + (this.dither ? this.dither * this.azar() : 0); s += fr[i]; }
        s /= VENTANA; for (let i = 0; i < VENTANA; i++) z[i] = ((fr[i] - s) - .97 * (fr[i ? i - 1 : 0] - s)) * hamming[i];
      }
      this.f2048(re, im);
      const pa = this.pa ||= new Float64Array(1024), pb = this.pb ||= new Float64Array(1024);
      for (let k = 0; k < 1024; k++) { const n = (2048 - k) & 2047, a = (re[k] + re[n]) / 2, b = (im[k] - im[n]) / 2, c = (im[k] + im[n]) / 2, d = (re[n] - re[k]) / 2; pa[k] = a * a + b * b; pb[k] = c * c + d * d; }
      for (let q = 0; q < (par ? 2 : 1); q++) { const P = q ? pb : pa; for (let b = 0; b < MEL; b++) { let e = 0; for (const [k, w] of this.mel[b]) e += P[k] * w; F[(t + q) * D + b] = Math.log(Math.max(e, 1.1920928955078125e-7)); } }
    }
    const at = t => Math.min(T - 1, Math.max(0, t)) * D;
    for (const c of [0, MEL]) for (let t = 0; t < T; t++) for (let b = 0; b < MEL; b++) F[t * D + c + MEL + b] = (2 * (F[at(t + 2) + c + b] - F[at(t - 2) + c + b]) + F[at(t + 1) + c + b] - F[at(t - 1) + c + b]) / 10;
    return { datos: F, T };
  }
  // aplica la máscara [T, 961] al espectro y reconstruye
  aplicar(x, mascara) {
    const T = cuadros(x.length), y = new Float64Array(x.length), n = new Float64Array(x.length), re = new Float64Array(VENTANA), im = new Float64Array(VENTANA);
    const M = (t, k) => mascara[t * BINS + (k <= 960 ? k : VENTANA - k)];
    for (let t = 0; t < T; t += 2) {
      const o1 = t * SALTO, par = t + 1 < T, o2 = o1 + SALTO;
      for (let i = 0; i < VENTANA; i++) { re[i] = x[o1 + i] * hamming[i]; im[i] = par ? x[o2 + i] * hamming[i] : 0; }
      this.f1920(re, im);
      const R = this.R ||= new Float64Array(VENTANA), I = this.I ||= new Float64Array(VENTANA);
      for (let k = 0; k < VENTANA; k++) { // separa ambos espectros, aplica cada máscara y los vuelve a juntar
        const j = k ? VENTANA - k : 0, ar = (re[k] + re[j]) / 2, ai = (im[k] - im[j]) / 2, br = (im[k] + im[j]) / 2, bi = (re[j] - re[k]) / 2, m1 = M(t, k), m2 = par ? M(t + 1, k) : 0;
        R[k] = ar * m1 - bi * m2; I[k] = -(ai * m1 + br * m2); // conjugado: la misma FFT sirve de inversa
      }
      this.f1920(R, I);
      for (let i = 0; i < VENTANA; i++) { const h = hamming[i]; y[o1 + i] += R[i] / VENTANA * h; n[o1 + i] += h * h; if (par) { y[o2 + i] -= I[i] / VENTANA * h; n[o2 + i] += h * h; } }
    }
    const out = new Float32Array(x.length); for (let i = 0; i < out.length; i++) out[i] = n[i] > 1e-11 ? y[i] / n[i] : 0; return out;
  }
}

// Mismo nivel de entrada que usa clearvoice (dos pasadas a -25 dB). Devuelve el factor aplicado.
export function factorNivel(x) {
  let s = 0; for (const v of x) s += v * v; s /= x.length; const n = 10 ** (-25 / 20), a = n / (Math.sqrt(s) + 1e-16), m = s * a * a;
  let p = 0, c = 0; for (const v of x) { const e = v * v * a * a; if (e > m) { p += e; c++; } } return c ? a * n / (Math.sqrt(p / c) + 1e-16) : 1;
}
