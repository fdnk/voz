package dev.fdnk.voz;

import java.nio.FloatBuffer;
import java.util.Arrays;

/** Recorre el audio por tramos. Copia fiel de web/src/motor/limpiar.js. Trabaja sobre archivos mapeados: un audio largo no llena la memoria. */
final class Limpiar {
    static final int TRAMO = 4 * Senal.SR, PASO = 3 * Senal.SR, BORDE = Senal.SR / 2;
    interface Inferir { float[] mascara(float[] rasgos, int T) throws Exception; }
    interface Avance { void a(double p, int desde, int hasta); }
    interface Cancelado { boolean ya(); }

    /** Devuelve false si se canceló. */
    static boolean correr(FloatBuffer x, FloatBuffer salida, int largo, Inferir modelo, Avance avance, Cancelado cancelado) throws Exception {
        final double k = factorNivel(x, largo) * 32768; final Senal senal = new Senal(); final int n = Math.max(1, (int) Math.ceil((largo - TRAMO) / (double) PASO) + 1); final float[] seg = new float[TRAMO];
        for (int i = 0; i < n; i++) {
            if (cancelado.ya()) return false;
            final boolean ultimo = i == n - 1; final int o = ultimo ? Math.max(0, largo - TRAMO) : i * PASO, hay = Math.min(largo - o, TRAMO);
            Arrays.fill(seg, 0); x.position(o); x.get(seg, 0, hay); for (int j = 0; j < TRAMO; j++) seg[j] = (float) (seg[j] * k);
            final float[] m = modelo.mascara(senal.rasgos(seg), Senal.cuadros(TRAMO)); if (!Float.isFinite(m[0] + m[m.length >> 1] + m[m.length - 1])) throw new IllegalStateException("resultado inválido");
            final float[] y = senal.aplicar(seg, m); final int a = i > 0 ? i * PASO + BORDE - o : 0, b = Math.min(hay, ultimo ? TRAMO : TRAMO - BORDE);
            for (int j = a; j < b; j++) y[j] = (float) (y[j] / k);
            salida.position(o + a); salida.put(y, a, b - a); avance.a((i + 1) / (double) n, o + a, o + b);
        }
        return true;
    }
    static double factorNivel(FloatBuffer x, int largo) {
        double s = 0; for (int i = 0; i < largo; i++) { double v = x.get(i); s += v * v; } s /= largo;
        double n = Math.pow(10, -25 / 20.0), a = n / (Math.sqrt(s) + 1e-16), m = s * a * a, p = 0; long c = 0;
        for (int i = 0; i < largo; i++) { double v = x.get(i), e = v * v * a * a; if (e > m) { p += e; c++; } }
        return c > 0 ? a * n / (Math.sqrt(p / c) + 1e-16) : 1;
    }
    /** Volumen de cada barra del dibujo que toca el tramo [desde, hasta), igual que picos() en onda.js. */
    static float[] picos(FloatBuffer y, int desde, int hasta, int barras) {
        final float[] p = new float[barras]; final double w = (hasta - desde) / (double) barras;
        for (int i = 0; i < barras; i++) { double s = 0; int c = 0; for (int j = (int) (i * w); j < (i + 1) * w && desde + j < hasta; j += 3) { double v = y.get(desde + j); s += v * v; c++; } p[i] = (float) Math.sqrt(s / Math.max(1, c)); }
        return p;
    }
}
