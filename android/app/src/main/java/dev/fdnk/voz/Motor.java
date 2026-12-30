package dev.fdnk.voz;

import ai.onnxruntime.*;
import android.content.Context;
import android.content.res.AssetFileDescriptor;
import java.io.FileInputStream;
import java.nio.*;
import java.nio.channels.FileChannel;
import java.util.Collections;

/** MossFormer2 corriendo nativo con ONNX Runtime. El modelo viaja dentro de la app. */
final class Motor implements Limpiar.Inferir, AutoCloseable {
    private final OrtEnvironment env = OrtEnvironment.getEnvironment(); private final OrtSession sesion; private final FloatBuffer entrada = ByteBuffer.allocateDirect(496 * Senal.D * 4).order(ByteOrder.nativeOrder()).asFloatBuffer(); private float[] mascara = new float[0];
    final int hilos = Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors() - 1));
    Motor(Context c) throws Exception {
        try (AssetFileDescriptor a = c.getAssets().openFd("modelo.onnx"); FileInputStream f = a.createInputStream(); OrtSession.SessionOptions o = new OrtSession.SessionOptions()) {
            o.setIntraOpNumThreads(hilos); o.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
            ByteBuffer b = f.getChannel().map(FileChannel.MapMode.READ_ONLY, a.getStartOffset(), a.getLength()); sesion = env.createSession(b, o);
        }
    }
    @Override public float[] mascara(float[] rasgos, int T) throws OrtException {
        entrada.clear(); entrada.put(rasgos); entrada.flip();
        try (OnnxTensor t = OnnxTensor.createTensor(env, entrada, new long[]{1, T, Senal.D}); OrtSession.Result r = sesion.run(Collections.singletonMap("fbanks", t))) {
            FloatBuffer m = ((OnnxTensor) r.get(0)).getFloatBuffer(); if (mascara.length != m.remaining()) mascara = new float[m.remaining()]; m.get(mascara); return mascara;
        }
    }
    @Override public void close() throws OrtException { sesion.close(); }
}
