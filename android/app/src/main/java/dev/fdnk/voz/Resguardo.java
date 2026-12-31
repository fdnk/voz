package dev.fdnk.voz;

import android.app.*;
import android.content.*;
import android.os.*;

/** Le avisa a Android que se está guardando un video, para que no cierre la app si se pasa a otra. */
public final class Resguardo extends Service {
    private static volatile boolean activo;
    static void empezar(Context c) { activo = true; c.startForegroundService(new Intent(c, Resguardo.class)); }
    static void terminar(Context c) { if (!activo) return; activo = false; new Handler(Looper.getMainLooper()).postDelayed(() -> { if (!activo) c.getApplicationContext().stopService(new Intent(c, Resguardo.class)); }, 1500); /* Android exige que un servicio recién pedido llegue a arrancar */ }
    private PowerManager.WakeLock despierto;
    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onCreate() { Servicio.canal(this); startForeground(3, Servicio.aviso(this, getString(R.string.guardando), 0, true, ""), Servicio.tipo()); android.util.Log.i("Voz", "primer plano: guardado, tipo " + getForegroundServiceType()); }
    @Override public int onStartCommand(Intent i, int f, int id) {
        startForeground(3, Servicio.aviso(this, getString(R.string.guardando), 0, true, ""), Servicio.tipo());
        if (despierto == null) { despierto = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "voz:guardado"); despierto.acquire(30 * 60 * 1000L); }
        if (!activo) stopSelf(); return START_NOT_STICKY;
    }
    @Override public void onTimeout(int id, int tipo) { stopSelf(); }
    @Override public void onDestroy() { if (despierto != null && despierto.isHeld()) despierto.release(); super.onDestroy(); }
}
