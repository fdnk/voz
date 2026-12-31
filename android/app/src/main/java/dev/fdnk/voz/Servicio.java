package dev.fdnk.voz;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.os.*;
import android.util.Log;
import java.io.*;
import java.nio.*;
import java.nio.channels.FileChannel;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.*;

/** Limpia en segundo plano: sigue aunque se cambie de app o se apague la pantalla. */
public final class Servicio extends Service {
    interface Escucha { void llega(JSONObject m); boolean visible(); }
    static final int BARRAS = 240; private static final AtomicInteger turno = new AtomicInteger(); private static final Object uno = new Object(); static volatile Escucha escucha;
    static void iniciar(Context c) { c.startForegroundService(new Intent(c, Servicio.class).putExtra("turno", turno.incrementAndGet())); }
    static void cancelar() { turno.incrementAndGet(); }

    private NotificationManager avisos;
    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onCreate() { avisos = getSystemService(NotificationManager.class); canal(this); }
    static void canal(Context c) { c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("limpieza", c.getString(R.string.canal), NotificationManager.IMPORTANCE_LOW)); }
    @Override public int onStartCommand(Intent i, int f, int id) {
        startForeground(1, aviso(this, getString(R.string.limpiando), 0, true, ""), tipo()); Log.i("Voz", "primer plano: limpieza, tipo " + getForegroundServiceType());
        final int yo = i == null ? -1 : i.getIntExtra("turno", -1); new Thread(() -> { synchronized (uno) { if (yo == turno.get()) trabajar(yo); } stopSelf(id); }, "limpieza").start(); return START_NOT_STICKY;
    }
    static int tipo() { return Build.VERSION.SDK_INT >= 35 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROCESSING : ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC; }
    @Override public void onTimeout(int id, int tipo) { cancelar(); decir("error", "mensaje", "tiempo"); stopSelf(); }

    static Notification aviso(Context c, String t, int p, boolean curso, String texto) {
        PendingIntent abrir = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class).setAction(Intent.ACTION_MAIN), PendingIntent.FLAG_IMMUTABLE); Notification.Builder b = new Notification.Builder(c, "limpieza").setSmallIcon(R.drawable.aviso).setColor(c.getColor(R.color.voz)).setContentTitle(t).setContentIntent(abrir).setOnlyAlertOnce(true).setOngoing(curso).setAutoCancel(!curso);
        if (curso) b.setProgress(100, p, p == 0); else b.setContentText(texto); return b.build();
    }
    private static void decir(Object... kv) { try { JSONObject o = new JSONObject().put("tipo", kv[0]); for (int i = 1; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]); Escucha e = escucha; if (e != null) e.llega(o); } catch (JSONException ignorada) { } }

    private void trabajar(int yo) {
        PowerManager.WakeLock despierto = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "voz:limpieza"); despierto.acquire(60 * 60 * 1000L);
        File d = Proyecto.carpeta(this), fl = new File(d, "limpio.f32"), fm = new File(d, "tramos.bin"); final long t0 = SystemClock.elapsedRealtime();
        try (RandomAccessFile a = new RandomAccessFile(new File(d, "entrada.f32"), "r"); RandomAccessFile b = new RandomAccessFile(fl, "rw"); RandomAccessFile c = new RandomAccessFile(fm, "rw")) {
            final int n = (int) (a.length() / 4), T = Limpiar.tramos(n); if (b.length() != a.length() || c.length() != T) { c.setLength(0); b.setLength(a.length()); c.setLength(T); } // si coinciden, sigue una limpieza cortada
            final ByteBuffer marcas = c.getChannel().map(FileChannel.MapMode.READ_WRITE, 0, T); int ya = 0; for (int i = 0; i < T; i++) ya += marcas.get(i); final double base = ya / (double) T; if (ya > 0) Log.i("Voz", "retoma la limpieza: " + ya + " de " + T + " tramos");
            final FloatBuffer x = a.getChannel().map(FileChannel.MapMode.READ_ONLY, 0, a.length()).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer(), y = b.getChannel().map(FileChannel.MapMode.READ_WRITE, 0, a.length()).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer();
            decir("preparando"); final boolean fin; final int hilos; final long t1; final double w = n / (double) BARRAS;
            try (Motor m = new Motor(this, Limpiar.tramos(n))) {
                hilos = m.hilos; t1 = SystemClock.elapsedRealtime();
                fin = Limpiar.correr(x, y, marcas, n, m.hilos, m::nueva, (p, hecho, desde, hasta) -> {
                    if (yo != turno.get()) return; int i = (int) (desde / w), z = Math.min(BARRAS, (int) Math.ceil(hasta / w)); JSONArray q = new JSONArray(); for (float v : Limpiar.picos(y, desde, hasta, Math.max(1, z - i))) try { q.put((double) v); } catch (JSONException e) { throw new IllegalStateException(e); }
                    decir("avance", "p", p, "seg", (SystemClock.elapsedRealtime() - t1) / 1000.0, "faltan", hecho > base ? (SystemClock.elapsedRealtime() - t1) / 1000.0 * (1 - hecho) / (hecho - base) : -1, "en", desde, "largo", hasta - desde, "picos", q); avisos.notify(1, aviso(this, getString(R.string.limpiando), (int) (p * 100), true, ""));
                }, () -> yo != turno.get());
            }
            if (!fin || yo != turno.get()) return; long t2 = SystemClock.elapsedRealtime(); Log.i("Voz", "limpieza: audio " + n / 48000 + " s, carga " + (t1 - t0) + " ms, proceso " + (t2 - t1) + " ms, hilos " + hilos);
            decir("hecho", "info", new JSONObject().put("medio", "nativo").put("hilos", hilos).put("carga", (t1 - t0) / 1000.0).put("seg", (t2 - t1) / 1000.0));
            Escucha e = escucha; if (e == null || !e.visible()) avisos.notify(2, aviso(this, getString(R.string.limpia), 100, false, getString(R.string.escuchar)));
        } catch (Throwable e) { Log.e("Voz", "limpieza", e); if (yo == turno.get()) decir("error", "mensaje", String.valueOf(e)); }
        finally { if (despierto.isHeld()) despierto.release(); }
    }
}
