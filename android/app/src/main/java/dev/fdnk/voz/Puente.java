package dev.fdnk.voz;

import android.content.*;
import android.media.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import java.io.*;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;

/** Lo que la interfaz web puede pedirle al teléfono. Los datos llegan en trozos para no llenar la memoria. */
final class Puente {
    private final MainActivity a; private OutputStream sale; private FileChannel canal; private ParcelFileDescriptor fd; private Uri destino; private final SharedPreferences notas;
    /** Al empezar borra el video a medio guardar que pudo dejar un cierre anterior. */
    Puente(MainActivity a) { this.a = a; notas = a.getSharedPreferences("guardado", 0); String u = notas.getString("pendiente", null); if (u != null) { borrar(Uri.parse(u)); notas.edit().remove("pendiente").apply(); } }
    private void borrar(Uri u) { try { a.getContentResolver().delete(u, null, null); } catch (RuntimeException ignorada) { } }

    @JavascriptInterface public synchronized void abrirAudio() throws IOException { soltar(); Proyecto.nuevo(a); File f = new File(Proyecto.carpeta(a), "entrada.f32"); /* archivo nuevo: una limpieza cancelada puede seguir leyendo el anterior */ sale = new FileOutputStream(f); }
    @JavascriptInterface public synchronized void abrirSalida(String nombre, String tipo) throws IOException {
        soltar(); boolean video = tipo.startsWith("video/"); ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, nombre); v.put(MediaStore.MediaColumns.MIME_TYPE, tipo); v.put(MediaStore.MediaColumns.RELATIVE_PATH, (video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_MUSIC) + "/Voz"); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        destino = a.getContentResolver().insert(video ? MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY) : MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v); if (destino == null) throw new IOException("galería"); notas.edit().putString("pendiente", destino.toString()).commit(); fd = a.getContentResolver().openFileDescriptor(destino, "rw"); canal = new FileOutputStream(fd.getFileDescriptor()).getChannel();
    }
    @JavascriptInterface public synchronized void trozo(String b64) throws IOException { sale.write(Base64.decode(b64, Base64.DEFAULT)); }
    /** Escribe directo en el video de la galería, sin juntarlo antes en memoria. */
    @JavascriptInterface public synchronized void trozoEn(double lugar, String b64) throws IOException { ByteBuffer b = ByteBuffer.wrap(Base64.decode(b64, Base64.DEFAULT)); for (long p = (long) lugar; b.hasRemaining(); ) p += canal.write(b, p); }
    private void cerrarArchivo() throws IOException { try { if (canal != null) canal.close(); if (fd != null) fd.close(); } finally { canal = null; fd = null; } }
    @JavascriptInterface public synchronized String cerrar() throws IOException {
        if (destino == null) { sale.close(); sale = null; return ""; } cerrarArchivo(); notas.edit().remove("pendiente").commit(); /* antes de publicarlo: un video terminado nunca se borra */ ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); a.getContentResolver().update(destino, v, null, null); String u = destino.toString(); destino = null; return u;
    }
    /** Abandona lo que quedó a medio escribir. */
    @JavascriptInterface public synchronized void soltar() { try { if (sale != null) sale.close(); cerrarArchivo(); } catch (IOException ignorada) { } sale = null; if (destino != null) { borrar(destino); notas.edit().remove("pendiente").apply(); } destino = null; }
    @JavascriptInterface public void resguardar(boolean si) { if (si) Resguardo.empezar(a); else Resguardo.terminar(a); }
    @JavascriptInterface public void avisarGuardado(boolean video) { if (!a.visible()) a.getSystemService(android.app.NotificationManager.class).notify(2, Servicio.aviso(a, a.getString(video ? R.string.video_guardado : R.string.audio_guardado), 100, false, a.getString(R.string.compartirlo))); }

    @JavascriptInterface public void anotar(String json) { a.atendido = true; Proyecto.anotar(a, json, a.abierto); }
    @JavascriptInterface public String proyecto() { return texto(Proyecto.leer(a)); }
    @JavascriptInterface public String buscar(String nombre, double tam) { return texto(Proyecto.buscar(a, nombre, (long) tam)); }
    @JavascriptInterface public String abrirProyecto(String id) { return texto(Proyecto.abrir(a, id)); }
    @JavascriptInterface public String historial() { return Proyecto.historial(a).toString(); }
    @JavascriptInterface public void quitar(String id) { Proyecto.quitar(a, id); }
    private static String texto(org.json.JSONObject o) { return o == null ? "" : o.toString(); }
    @JavascriptInterface public void usarProyecto(String uri) { a.abierto = Uri.parse(uri); }
    @JavascriptInterface public void dejar() { a.atendido = true; Proyecto.dejar(a); }
    @JavascriptInterface public boolean repetida() { return a.repetida; }

    @JavascriptInterface public void limpiar() { Servicio.iniciar(a); }
    @JavascriptInterface public void cancelar() { Servicio.cancelar(); }
    @JavascriptInterface public void pedirAvisos() { a.runOnUiThread(a::pedirAvisos); }
    /** Dice si hay auriculares conectados, con cable o Bluetooth. Un parlante Bluetooth no se puede distinguir. */
    @JavascriptInterface public boolean auriculares() {
        for (AudioDeviceInfo d : a.getSystemService(AudioManager.class).getDevices(AudioManager.GET_DEVICES_OUTPUTS)) switch (d.getType()) { case AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES, AudioDeviceInfo.TYPE_USB_HEADSET, AudioDeviceInfo.TYPE_USB_DEVICE, AudioDeviceInfo.TYPE_BLUETOOTH_A2DP, AudioDeviceInfo.TYPE_BLE_HEADSET, AudioDeviceInfo.TYPE_HEARING_AID: return true; default: }
        return false;
    }
    @JavascriptInterface public String compartido() { return a.tomarCompartido(); }
    @JavascriptInterface public void compartir(String uri, String tipo) { Uri u = Uri.parse(uri); Intent i = new Intent(Intent.ACTION_SEND).setType(tipo).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); i.setClipData(ClipData.newRawUri("", u)); a.runOnUiThread(() -> a.startActivity(Intent.createChooser(i, null))); }
    /** El mismo idioma que usan los avisos: español si el teléfono está en español, si no inglés. */
    @JavascriptInterface public String idioma() { return a.getString(R.string.idioma); }
    @JavascriptInterface public String version() { try { return a.getPackageManager().getPackageInfo(a.getPackageName(), 0).versionName; } catch (android.content.pm.PackageManager.NameNotFoundException e) { return ""; } }
    @JavascriptInterface public void decir(String t) { a.runOnUiThread(() -> Toast.makeText(a, t, Toast.LENGTH_SHORT).show()); }
}
