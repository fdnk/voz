package dev.fdnk.voz;

import java.nio.*;
import java.util.Arrays;

/**
 * Recorre el audio por tramos. Hace las mismas cuentas que web/src/motor/limpiar.js, pero con varios tramos a la vez, uno por núcleo:
 * rinde más que repartir cada tramo entre núcleos, sobre todo en teléfonos que mezclan núcleos rápidos y lentos.
 * Trabaja sobre archivos mapeados: un audio largo no llena la memoria.
 */
final class Limpiar {
    static final int TRAMO = 4 * Senal.SR, PASO = 3 * Senal.SR, BORDE = Senal.SR / 2;
    interface Inferir { float[] mascara(float[] rasgos, int T) throws Exception; }
    /** Da a cada hilo su propio Inferir. Se llama desde ese hilo. */
    interface Fabrica { Inferir nueva() throws Exception; }
    /** p: parte terminada. q: parte hecha contando lo que está a medias, para estimar cuánto falta. */
    interface Avance { void a(double p, double q, int desde, int hasta); }
    interface Cancelado { boolean ya(); }

    static int tramos(int largo) { return Math.max(1, (int) Math.ceil((largo - TRAMO) / (double) PASO) + 1); }

    /** marcas: un byte por tramo, 1 si ya está en la salida. Permite seguir una limpieza cortada. Devuelve false si se canceló. */
    static boolean correr(FloatBuffer x, FloatBuffer salida, ByteBuffer marcas, int largo, int hilos, Fabrica fabrica, Avance avance, Cancelado cancelado) throws Exception {
        final Limpiar l = new Limpiar(x, salida, marcas, largo, fabrica, avance, cancelado); final Thread[] otros = new Thread[Math.max(1, Math.min(hilos, l.n))];
        l.retomar(); for (int i = 0; i < otros.length; i++) (otros[i] = new Thread(l::trabajar, "tramos-" + i)).start();
        for (Thread t : otros) t.join();
        if (l.falla instanceof Exception e) throw e; if (l.falla != null) throw new RuntimeException(l.falla); return l.hechos == l.n;
    }

    private final FloatBuffer x, salida; private final ByteBuffer marcas; private final int largo, n; private final double k; private final Fabrica fabrica; private final Avance avance; private final Cancelado cancelado;
    private int proximo, hechos, curso; private double semilla = 1; private Throwable falla;
    private Limpiar(FloatBuffer x, FloatBuffer salida, ByteBuffer marcas, int largo, Fabrica f, Avance a, Cancelado c) { this.x = x; this.salida = salida; this.marcas = marcas; this.largo = largo; n = tramos(largo); k = factorNivel(x, largo) * 32768; fabrica = f; avance = a; cancelado = c; }

    private int inicio(int i) { return i == n - 1 ? Math.max(0, largo - TRAMO) : i * PASO; }
    private int desde(int i) { return i > 0 ? i * PASO + BORDE : 0; }
    private int hasta(int i) { return i == n - 1 ? Math.min(largo, inicio(i) + TRAMO) : inicio(i) + TRAMO - BORDE; }
    private synchronized void retomar() { for (int i = 0; i < n; i++) if (marcas.get(i) == 1) { hechos++; avance.a(hechos / (double) n, hechos / (double) n, desde(i), hasta(i)); } }

    /** Entrega el próximo tramo, con la semilla de ruido que le tocaría si se hicieran en orden. Devuelve -1 si no hay más. */
    private synchronized int tomar(Senal s) {
        while (proximo < n && marcas.get(proximo) == 1) { semilla = Senal.saltar(semilla, TRAMO); proximo++; }
        if (falla != null || proximo == n || cancelado.ya()) return -1; s.semilla = semilla; semilla = Senal.saltar(semilla, TRAMO); curso++; return proximo++;
    }
    private synchronized void listo(int i, int desde, int hasta) { marcas.put(i, (byte) 1); hechos++; curso--; avance.a(hechos / (double) n, (hechos + curso * .5) / n, desde, hasta); }
    private synchronized void fallo(Throwable e) { if (falla == null) falla = e; }

    private void trabajar() {
        try {
            final Inferir modelo = fabrica.nueva(); final Senal senal = new Senal(); final FloatBuffer x = this.x.duplicate(), salida = this.salida.duplicate(); final float[] seg = new float[TRAMO];
            for (int i; (i = tomar(senal)) >= 0; ) {
                final int o = inicio(i), hay = Math.min(largo - o, TRAMO);
                Arrays.fill(seg, 0); x.position(o); x.get(seg, 0, hay); for (int j = 0; j < TRAMO; j++) seg[j] = (float) (seg[j] * k);
                final float[] m = modelo.mascara(senal.rasgos(seg), Senal.cuadros(TRAMO)); if (!Float.isFinite(m[0] + m[m.length >> 1] + m[m.length - 1])) throw new IllegalStateException("resultado inválido");
                final float[] y = senal.aplicar(seg, m); final int a = desde(i) - o, b = hasta(i) - o;
                for (int j = a; j < b; j++) y[j] = (float) (y[j] / k);
                salida.position(o + a); salida.put(y, a, b - a); listo(i, o + a, o + b);
            }
        } catch (Throwable e) { fallo(e); }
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
