package dev.fdnk.voz;

import ai.onnxruntime.*;
import android.app.ActivityManager;
import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.os.Process;
import java.io.FileInputStream;
import java.nio.*;
import java.nio.channels.FileChannel;
import java.util.Collections;

/** MossFormer2 corriendo nativo con ONNX Runtime. El modelo viaja dentro de la app y todos los hilos comparten una sola copia. */
final class Motor implements AutoCloseable {
    static { try { android.system.Os.setenv("ORT_DISABLE_TELEMETRY", "1", true); } catch (android.system.ErrnoException e) { throw new IllegalStateException(e); } } // antes de cargar ONNX Runtime: apaga toda su telemetría
    private static final long POR_TRAMO = 90L << 20; // memoria que pide cada tramo en curso, con margen
    private final OrtEnvironment env = OrtEnvironment.getEnvironment(); private final OrtSession sesion;
    /** Cuántos tramos conviene limpiar a la vez. */
    final int hilos;
    Motor(Context c, int tramos) throws Exception {
        final int nucleos = Runtime.getRuntime().availableProcessors();
        try (AssetFileDescriptor a = c.getAssets().openFd("modelo.onnx"); FileInputStream f = a.createInputStream(); OrtSession.SessionOptions o = new OrtSession.SessionOptions()) {
            o.setIntraOpNumThreads(tramos > 2 ? 1 : Math.max(1, Math.min(4, nucleos - 1))); o.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT); o.setCPUArenaAllocator(false); o.setMemoryPatternOptimization(false);
            ByteBuffer b = f.getChannel().map(FileChannel.MapMode.READ_ONLY, a.getStartOffset(), a.getLength()); sesion = env.createSession(b, o);
        }
        ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo(); c.getSystemService(ActivityManager.class).getMemoryInfo(m);
        hilos = tramos > 2 ? (int) Math.max(1, Math.min(Math.min(nucleos, 8), (m.availMem - m.threshold) / POR_TRAMO)) : 1;
    }
    Limpiar.Inferir nueva() {
        Process.setThreadPriority(Process.THREAD_PRIORITY_DEFAULT + Process.THREAD_PRIORITY_LESS_FAVORABLE); // la interfaz va primero
        final FloatBuffer entrada = ByteBuffer.allocateDirect(496 * Senal.D * 4).order(ByteOrder.nativeOrder()).asFloatBuffer(); final float[][] mascara = {new float[0]};
        return (rasgos, T) -> {
            entrada.clear(); entrada.put(rasgos); entrada.flip();
            try (OnnxTensor t = OnnxTensor.createTensor(env, entrada, new long[]{1, T, Senal.D}); OrtSession.Result r = sesion.run(Collections.singletonMap("fbanks", t))) {
                FloatBuffer m = ((OnnxTensor) r.get(0)).getFloatBuffer(); if (mascara[0].length != m.remaining()) mascara[0] = new float[m.remaining()]; m.get(mascara[0]); return mascara[0];
            }
        };
    }
    @Override public void close() throws OrtException { sesion.close(); }
}
