package dev.fdnk.voz;

import static org.junit.Assert.*;
import android.app.Instrumentation;
import android.content.*;
import android.os.*;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.*;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Android 10 a 14 usa dataSync y 15 en adelante mediaProcessing, tanto al limpiar como al guardar. */
@RunWith(AndroidJUnit4.class)
public class TipoTest {
    private final Instrumentation in = InstrumentationRegistry.getInstrumentation(); private final Context app = in.getTargetContext();
    private String registro() throws IOException { try (InputStream s = new ParcelFileDescriptor.AutoCloseInputStream(in.getUiAutomation().executeShellCommand("logcat -d -s Voz:I ORTTelemetry:V AndroidRuntime:E"))) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; for (int k; (k = s.read(b)) > 0; ) o.write(b, 0, k); return o.toString("UTF-8"); } }
    private void esperar(String que, int seg) throws IOException { for (int i = 0; i < seg * 2; i++) { if (registro().contains(que)) return; SystemClock.sleep(500); } fail("no llegó: " + que + "\n" + registro()); }

    @Test public void usaElTipoDeCadaVersion() throws Exception {
        int tipo = Build.VERSION.SDK_INT >= 35 ? 8192 : 1; // FOREGROUND_SERVICE_TYPE_MEDIA_PROCESSING y _DATA_SYNC
        in.startActivitySync(new Intent(app, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        Proyecto.nuevo(app); try (OutputStream o = new FileOutputStream(new File(Proyecto.carpeta(app), "entrada.f32"))) { o.write(new byte[48000 * 4 * 4]); }
        Servicio.iniciar(app); esperar("primer plano: limpieza, tipo " + tipo + "\n", 30); esperar("limpieza: audio 4 s", 180); // y además termina
        for (String p : new String[]{"INTERNET", "ACCESS_NETWORK_STATE"}) assertEquals(p, android.content.pm.PackageManager.PERMISSION_DENIED, app.checkSelfPermission("android.permission." + p));
        assertEquals("la telemetría de ONNX Runtime tiene que estar apagada", "1", android.system.Os.getenv("ORT_DISABLE_TELEMETRY")); assertFalse("ONNX Runtime inició su telemetría", registro().contains("ORTTelemetry"));
        Resguardo.empezar(app); esperar("primer plano: guardado, tipo " + tipo + "\n", 30); Resguardo.terminar(app);
        Bundle b = new Bundle(); b.putString("stream", "\nAndroid " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + "): tipo " + tipo + " al limpiar y al guardar\n"); in.sendStatus(0, b);
    }
}
