package dev.fdnk.voz;

import java.nio.*; import java.nio.file.*;

/** Corre el motor con una máscara de prueba, igual que pruebas/cotejo.mjs, y compara con la salida de la versión web. */
public final class Cotejo {
    static float[] leer(String f) throws Exception { FloatBuffer b = ByteBuffer.wrap(Files.readAllBytes(Paths.get(f))).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer(); float[] x = new float[b.remaining()]; b.get(x); return x; }
    static float[] mascara(float[] r, int T) { float[] m = new float[T * Senal.BINS]; for (int t = 0; t < T; t++) for (int k = 0; k < Senal.BINS; k++) m[t * Senal.BINS + k] = (float) (1 / (1 + Math.exp(-(r[t * 180 + k * 60 / 961] - 10) / 3.0 - r[t * 180 + 60 + k * 60 / 961]))); return m; }
    public static void main(String[] a) throws Exception {
        float[] x = leer(a[0]), web = leer(a[1]), y = new float[x.length]; ByteBuffer marcas = ByteBuffer.allocate(Limpiar.tramos(x.length)); int[] van = {0}; long t = System.nanoTime(); 
        // Se corta por la mitad y se retoma: tiene que dar lo mismo que de un tirón.
        boolean entera = Limpiar.correr(FloatBuffer.wrap(x), FloatBuffer.wrap(y), marcas, x.length, 3, () -> Cotejo::mascara, (p, q, d, h) -> van[0]++, () -> van[0] >= 3); int cortada = van[0]; Limpiar.correr(FloatBuffer.wrap(x), FloatBuffer.wrap(y), marcas, x.length, 4, () -> Cotejo::mascara, (p, q, d, h) -> { }, () -> false); System.out.println("cortada en " + cortada + " de " + marcas.capacity() + " tramos"); if (entera || cortada >= marcas.capacity()) System.exit(1);
        double seg = (System.nanoTime() - t) / 1e9;
        double e = 0, s = 0, peor = 0; for (int i = 0; i < y.length; i++) { double d = y[i] - web[i]; e += d * d; s += web[i] * (double) web[i]; peor = Math.max(peor, Math.abs(d)); }
        double db = 10 * Math.log10(s / (e + 1e-30)); System.out.printf("parecido a la web: %.1f dB, peor diferencia %.2e, señal: %.1f s con 4 hilos para %d s de audio%n", db, peor, seg, x.length / 48000); if (!(db > 100) || s == 0) { System.out.println("NO COINCIDE"); System.exit(1); }
    }
}
