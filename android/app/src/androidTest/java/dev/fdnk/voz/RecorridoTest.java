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
    private void orden(String c) throws Exception { try (InputStream s = new FileInputStream(in.getUiAutomation().executeShellCommand(c).getFileDescriptor())) { while (s.read() >= 0) { } } }
    /** En el emulador el inicio de Android se cuelga y su cartel tapa la app: al cerrarlo, se va. */
    private void despejar() throws Exception { orden("am force-stop com.google.android.apps.nexuslauncher"); SystemClock.sleep(700); }
    private void foto(String n) throws Exception { despejar(); Bitmap b = in.getUiAutomation().takeScreenshot(); if (b == null) return; try (OutputStream o = new FileOutputStream(new File(app.getCacheDir(), n + ".png"))) { b.compress(Bitmap.CompressFormat.PNG, 100, o); } }

    /** Desliza con el dedo un elemento del historial, en coordenadas reales de la pantalla. */
    private void deslizar(String sel) throws Exception {
        String[] p = js("(r=>[r.left+r.width*.85,r.left+r.width*.15,r.top+r.height/2].map(v=>Math.round(v*devicePixelRatio)).join())(document.querySelector('" + sel + "').getBoundingClientRect())").replace("\"", "").split(","); int[] o = new int[2]; in.runOnMainSync(() -> a.web.getLocationOnScreen(o)); int y = o[1] + Integer.parseInt(p[2]); android.util.Log.i("Voz", "desliza en " + String.join(",", p) + " + " + o[0] + "," + o[1]);
        orden("input swipe " + (o[0] + Integer.parseInt(p[0])) + " " + y + " " + (o[0] + Integer.parseInt(p[1])) + " " + y + " 400");
    }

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
        // Historial: la flechita vuelve al inicio, el video queda en la lista con su imagen y se abre sin limpiar de nuevo.
        js("document.getElementById('volver').click()"); esperar("document.body.dataset.paso==='inicio'&&document.querySelectorAll('#lista li').length===1", 10); js("document.getElementById('historial').open=true"); esperar("document.querySelector('.mini img')?.naturalWidth>0", 10); foto("7-historial");
        js("document.querySelector('.abre').click()"); esperar("document.body.dataset.paso==='listo'&&!document.getElementById('listo').hidden", 15); assertEquals("se perdió el ajuste", "true", js("[...document.querySelectorAll('.fila')].find(e=>e.textContent.includes('las S')).querySelector('[type=checkbox]').checked")); js("document.getElementById('volver').click()"); esperar("document.body.dataset.paso==='inicio'", 10);

        // Un audio, como los de WhatsApp
        ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, "nota.ogg"); v.put(MediaStore.MediaColumns.MIME_TYPE, "audio/ogg"); Uri n = r.insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, v);
        try (InputStream i = in.getContext().getAssets().open("nota.ogg"); OutputStream o = r.openOutputStream(n)) { byte[] b = new byte[65536]; for (int k; (k = i.read(b)) > 0; ) o.write(b, 0, k); }
        app.startActivity(new Intent(Intent.ACTION_SEND).setClass(app, MainActivity.class).setType("audio/ogg").putExtra(Intent.EXTRA_STREAM, n).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        esperar("document.body.dataset.paso==='proceso'", 20); esperar("document.body.dataset.paso==='listo'", 300); js("document.getElementById('auriculares').close()"); foto("8-audio");
        js("document.getElementById('guardar').click()"); esperar("document.getElementById('nota-pie').textContent.includes('música')", 120);
        try (Cursor c = r.query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, new String[]{MediaStore.MediaColumns.SIZE}, MediaStore.MediaColumns.DISPLAY_NAME + " LIKE ?", new String[]{"nota - voz limpia%"}, null)) { assertTrue("el audio no está guardado", c != null && c.moveToFirst() && c.getLong(0) > 20000); }

        // Deslizar borra sólo ese
        js("document.getElementById('volver').click()"); esperar("document.querySelectorAll('#lista li').length===2", 10); js("document.getElementById('historial').open=true;document.getElementById('historial').scrollIntoView()"); despejar(); js("window.__p=[];for(const t of ['pointerdown','pointermove','pointerup','pointercancel'])addEventListener(t,e=>__p.push(t.slice(7)+':'+Math.round(e.clientX)+','+Math.round(e.clientY)+':'+(e.target.className||e.target.tagName)),true)"); deslizar(".abre"); android.util.Log.i("Voz", "gesto: " + js("__p.join(' ')+' | '+JSON.stringify(document.querySelector('#lista li').getBoundingClientRect())+' '+devicePixelRatio+' '+document.querySelector('#lista li').className")); foto("9-deslizar"); esperar("!!document.querySelector('.deshacer')", 3); esperar("document.querySelectorAll('#lista li').length===1", 10); assertTrue("borró el que no era", js("document.getElementById('lista').innerText").contains("prueba"));
    }
}
