package dev.fdnk.voz;

import java.util.Arrays;

/** Procesamiento de señal que rodea a MossFormer2. Copia fiel de web/src/motor/senal.js: si cambia uno, cambia el otro. */
final class Senal {
    static final int SR = 48000, VENTANA = 1920, SALTO = 384, BINS = VENTANA / 2 + 1, MEL = 60, D = MEL * 3;
    private static final double[] HAMMING = new double[VENTANA];
    static { for (int i = 0; i < VENTANA; i++) HAMMING[i] = .54 - .46 * Math.cos(2 * Math.PI * i / (VENTANA - 1)); }

    static int cuadros(int n) { return 1 + (n - VENTANA) / SALTO; }

    /** FFT compleja de radix mixto (2, 3, 4, 5), algoritmo de Stockham. */
    static final class FFT {
        private final int n; private final int[] fac; private final double[] cos, sin, tr = new double[5], ti = new double[5]; private double[] ar, ai, br, bi;
        FFT(int n) {
            this.n = n; int[] f = new int[32]; int c = 0, r = n;
            for (int p : new int[]{4, 2, 3, 5}) while (r % p == 0) { f[c++] = p; r /= p; }
            if (r != 1) throw new IllegalArgumentException("tamaño de FFT no soportado");
            fac = Arrays.copyOf(f, c); cos = new double[n]; sin = new double[n]; ar = new double[n]; ai = new double[n]; br = new double[n]; bi = new double[n];
            for (int i = 0; i < n; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = -Math.sin(2 * Math.PI * i / n); }
        }
        void correr(double[] re, double[] im) {
            System.arraycopy(re, 0, ar, 0, n); System.arraycopy(im, 0, ai, 0, n); int l = n, m = 1;
            for (int p : fac) {
                l /= p; final int paso = n / p;
                for (int j = 0; j < l; j++) for (int k = 0; k < m; k++) {
                    for (int q = 0; q < p; q++) { int a = k + m * (j + q * l); tr[q] = ar[a]; ti[q] = ai[a]; }
                    for (int u = 0; u < p; u++) {
                        double sr = tr[0], si = ti[0];
                        for (int q = 1; q < p; q++) { int w = (q * u * paso) % n; double c = cos[w], s = sin[w]; sr += tr[q] * c - ti[q] * s; si += tr[q] * s + ti[q] * c; }
                        int w = (j * u * m) % n, b = k + m * (u + p * j); double c = cos[w], s = sin[w];
                        br[b] = sr * c - si * s; bi[b] = sr * s + si * c;
                    }
                }
                m *= p; double[] x = ar; ar = br; br = x; x = ai; ai = bi; bi = x;
            }
            System.arraycopy(ar, 0, re, 0, n); System.arraycopy(ai, 0, im, 0, n);
        }
    }

    private final FFT f2048 = new FFT(2048), f1920 = new FFT(1920);
    private final int[] melDesde = new int[MEL]; private final double[][] melPeso = new double[MEL][];
    double semilla = 1;

    Senal() {
        double a = mel(20), d = (mel(SR / 2.0) - a) / (MEL + 1);
        for (int b = 0; b < MEL; b++) {
            double L = a + b * d, C = L + d, R = C + d; double[] p = new double[1024]; int ini = -1, fin = -1;
            for (int k = 0; k < 1024; k++) { double m = mel((double) k * SR / 2048), w = Math.min((m - L) / (C - L), (R - m) / (R - C)); if (w > 0) { if (ini < 0) ini = k; fin = k; p[k] = w; } }
            melDesde[b] = Math.max(0, ini); melPeso[b] = ini < 0 ? new double[0] : Arrays.copyOfRange(p, ini, fin + 1);
        }
    }
    private static double mel(double f) { return 1127 * Math.log(1 + f / 700); }

    // La semilla es double, como en JavaScript, para que el ruido salga idéntico al de la versión web.
    private static final int SALTO_SEMILLA = 0x6D2B79F5;
    /** Semilla que queda después de sacar los rasgos de un audio de n muestras. Suma de a una para redondear igual que uniforme(). */
    static double saltar(double semilla, int n) { for (int i = cuadros(n) * VENTANA * 2; i > 0; i--) semilla += SALTO_SEMILLA; return semilla; }
    private double uniforme() {
        semilla += SALTO_SEMILLA; int t = (int) (long) semilla; t = (t ^ t >>> 15) * (t | 1); t ^= t + (t ^ t >>> 7) * (t | 61);
        return ((t ^ t >>> 14) & 0xFFFFFFFFL) / 4294967296.0;
    }
    private double azar() { double a = Math.sqrt(-2 * Math.log(1 - uniforme())); return a * Math.cos(2 * Math.PI * uniforme()); }

    /** Audio en escala de 16 bits -> [T, 180]: 60 bandas mel más primera y segunda derivada. */
    float[] rasgos(float[] x) {
        final int T = cuadros(x.length); final float[] F = new float[T * D]; final double[] re = new double[2048], im = new double[2048], fr = new double[VENTANA], pa = new double[1024], pb = new double[1024];
        for (int t = 0; t < T; t += 2) {
            final int c = t + 1 < T ? 2 : 1; Arrays.fill(re, 0); Arrays.fill(im, 0);
            for (int q = 0; q < c; q++) {
                int o = (t + q) * SALTO; double[] z = q == 1 ? im : re; double s = 0;
                for (int i = 0; i < VENTANA; i++) { fr[i] = x[o + i] + azar(); s += fr[i]; }
                s /= VENTANA; for (int i = 0; i < VENTANA; i++) z[i] = ((fr[i] - s) - .97 * (fr[i > 0 ? i - 1 : 0] - s)) * HAMMING[i];
            }
            f2048.correr(re, im);
            for (int k = 0; k < 1024; k++) { int n = (2048 - k) & 2047; double a = (re[k] + re[n]) / 2, b = (im[k] - im[n]) / 2, e = (im[k] + im[n]) / 2, d = (re[n] - re[k]) / 2; pa[k] = a * a + b * b; pb[k] = e * e + d * d; }
            for (int q = 0; q < c; q++) { double[] P = q == 1 ? pb : pa; for (int b = 0; b < MEL; b++) { double e = 0; double[] w = melPeso[b]; int k0 = melDesde[b]; for (int k = 0; k < w.length; k++) e += P[k0 + k] * w[k]; F[(t + q) * D + b] = (float) Math.log(Math.max(e, 1.1920928955078125e-7)); } }
        }
        for (int c = 0; c <= MEL; c += MEL) for (int t = 0; t < T; t++) {
            int a = Math.min(T - 1, t + 2) * D + c, b = Math.max(0, t - 2) * D + c, e = Math.min(T - 1, t + 1) * D + c, f = Math.max(0, t - 1) * D + c, s = t * D + c + MEL;
            for (int k = 0; k < MEL; k++) F[s + k] = (float) ((2 * ((double) F[a + k] - F[b + k]) + F[e + k] - F[f + k]) / 10);
        }
        return F;
    }

    /** Aplica la máscara [T, 961] al espectro y reconstruye el audio. */
    float[] aplicar(float[] x, float[] M) {
        final int T = cuadros(x.length); final double[] y = new double[x.length], n = new double[x.length], re = new double[VENTANA], im = new double[VENTANA], R = new double[VENTANA], I = new double[VENTANA];
        for (int t = 0; t < T; t += 2) {
            final int o1 = t * SALTO, o2 = o1 + SALTO; final boolean par = t + 1 < T;
            for (int i = 0; i < VENTANA; i++) { re[i] = x[o1 + i] * HAMMING[i]; im[i] = par ? x[o2 + i] * HAMMING[i] : 0; }
            f1920.correr(re, im);
            for (int k = 0; k < VENTANA; k++) {
                int j = k > 0 ? VENTANA - k : 0, b = k <= 960 ? k : VENTANA - k; double ar = (re[k] + re[j]) / 2, ai = (im[k] - im[j]) / 2, br = (im[k] + im[j]) / 2, bi = (re[j] - re[k]) / 2, m1 = M[t * BINS + b], m2 = par ? M[(t + 1) * BINS + b] : 0;
                R[k] = ar * m1 - bi * m2; I[k] = -(ai * m1 + br * m2);
            }
            f1920.correr(R, I);
            for (int i = 0; i < VENTANA; i++) { double h = HAMMING[i]; y[o1 + i] += R[i] / VENTANA * h; n[o1 + i] += h * h; if (par) { y[o2 + i] -= I[i] / VENTANA * h; n[o2 + i] += h * h; } }
        }
        final float[] s = new float[x.length]; for (int i = 0; i < s.length; i++) s[i] = n[i] > 1e-11 ? (float) (y[i] / n[i]) : 0; return s;
    }
}
