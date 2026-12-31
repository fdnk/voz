package dev.fdnk.voz;

import static org.junit.Assert.*;
import android.app.Instrumentation;
import android.content.*;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.SystemClock;
import android.provider.MediaStore;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.*;
import java.util.concurrent.*;
import org.junit.*;
import org.junit.runner.RunWith;

/** Recorre la app como una persona: comparte un video, espera la limpieza, prende un ajuste y guarda. */
@RunWith(AndroidJUnit4.class)
public class RecorridoTest {
    private final Instrumentation in = InstrumentationRegistry.getInstrumentation(); private final Context app = in.getTargetContext(); private MainActivity a;
    private String js(String c) throws Exception { CompletableFuture<String> f = new CompletableFuture<>(); in.runOnMainSync(() -> a.web.evaluateJavascript(c, f::complete)); return f.get(60, TimeUnit.SECONDS); }
    private void esperar(String c, int seg) throws Exception { long fin = SystemClock.elapsedRealtime() + seg * 1000L; while (!"true".equals(js(c))) { if (SystemClock.elapsedRealtime() > fin) { foto("falla"); fail("no llegó: " + c + " | " + js("document.body.dataset.paso+' | '+document.getElementById('que').textContent+' | '+document.getElementById('error').textContent+' | '+document.getElementById('nota-pie').textContent")); } SystemClock.sleep(300); } }
    private void foto(String n) throws Exception { SystemClock.sleep(700); Bitmap b = in.getUiAutomation().takeScreenshot(); if (b == null) return; try (OutputStream o = new FileOutputStream(new File(app.getCacheDir(), n + ".png"))) { b.compress(Bitmap.CompressFormat.PNG, 100, o); } }

    private Uri aGaleria(ContentResolver r, String n) throws Exception {
        ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, n); v.put(MediaStore.MediaColumns.MIME_TYPE, "video/mp4"); Uri u = r.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
        try (InputStream i = in.getContext().getAssets().open(n); OutputStream o = r.openOutputStream(u)) { byte[] b = new byte[65536]; for (int k; (k = i.read(b)) > 0; ) o.write(b, 0, k); } return u;
    }

    @Test public void limpiaAjustaYGuarda() throws Exception {
        ContentResolver r = app.getContentResolver(); Uri u = aGaleria(r, "prueba.mp4"); aGaleria(r, "larga.mp4"); // la larga la usa pruebas/cierre.sh
        a = (MainActivity) in.startActivitySync(new Intent(Intent.ACTION_SEND).setClass(app, MainActivity.class).setType("video/mp4").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        esperar("!!window.__atras", 60); esperar("document.body.dataset.paso!=='inicio'", 60); esperar("document.getElementById('auriculares').open", 60); assertEquals("tiene que salir durante la limpieza", "\"proceso\"", js("document.body.dataset.paso")); SystemClock.sleep(1500); foto("1-auriculares"); js("document.getElementById('cascos-ok').click()"); esperar("!document.getElementById('auriculares').open", 5); SystemClock.sleep(3000); foto("1-limpiando");
        esperar("document.body.dataset.paso==='listo'", 600); SystemClock.sleep(1500); foto("2-listo");
        js("document.getElementById('mas').open=true;[...document.querySelectorAll('.fila')].find(e=>e.textContent.includes('las S')).querySelector('[type=checkbox]').click()"); esperar("document.body.classList.contains('suena')", 20); js("document.querySelector('.previa:not([hidden])').scrollIntoView({block:'center'})"); foto("3-ajuste");
        // Android recrea la pantalla: tiene que volver al mismo lugar, sin limpiar de nuevo y con el ajuste puesto.
        SystemClock.sleep(800); Instrumentation.ActivityMonitor m = in.addMonitor(MainActivity.class.getName(), null, false); in.runOnMainSync(a::recreate); a = (MainActivity) in.waitForMonitorWithTimeout(m, 20000); assertNotNull("no volvió", a);
        esperar("document.body?.dataset.paso==='listo'", 15); assertEquals("el ajuste se perdió", "true", js("[...document.querySelectorAll('.fila')].find(e=>e.textContent.includes('las S')).querySelector('[type=checkbox]').checked")); js("document.getElementById('play').click()"); esperar("document.body.classList.contains('suena')", 20);
        js("document.getElementById('guardar').click()"); assertEquals("guardar tiene que pausar", "false", js("document.body.classList.contains('suena')")); esperar("document.getElementById('nota-pie').textContent.includes('galer')", 180); foto("4-guardado");
        try (Cursor c = r.query(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, new String[]{MediaStore.MediaColumns._ID, MediaStore.MediaColumns.SIZE}, MediaStore.MediaColumns.DISPLAY_NAME + " LIKE ?", new String[]{"prueba - voz limpia%"}, null)) {
            assertTrue("no está en la galería", c != null && c.moveToFirst()); assertTrue("vacío", c.getLong(1) > 50000); Uri s = ContentUris.withAppendedId(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, c.getLong(0));
            try (InputStream i = r.openInputStream(s); OutputStream o = new FileOutputStream(new File(app.getCacheDir(), "salida.mp4"))) { byte[] b = new byte[65536]; for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n); }
        }
    }
}
