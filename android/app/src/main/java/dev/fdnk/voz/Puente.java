package dev.fdnk.voz;

import android.content.*;
import android.media.*;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import java.io.*;

/** Lo que la interfaz web puede pedirle al teléfono. Los datos llegan en trozos para no llenar la memoria. */
final class Puente {
    private final MainActivity a; private OutputStream sale; private Uri destino;
    Puente(MainActivity a) { this.a = a; }

    @JavascriptInterface public synchronized void abrirAudio() throws IOException { soltar(); File f = new File(Servicio.carpeta(a), "entrada.f32"); f.delete(); /* archivo nuevo: una limpieza cancelada puede seguir leyendo el anterior */ sale = new FileOutputStream(f); }
    @JavascriptInterface public synchronized void abrirSalida(String nombre, String tipo) throws IOException {
        soltar(); boolean video = tipo.startsWith("video/"); ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, nombre); v.put(MediaStore.MediaColumns.MIME_TYPE, tipo); v.put(MediaStore.MediaColumns.RELATIVE_PATH, (video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_MUSIC) + "/Voz"); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        destino = a.getContentResolver().insert(video ? MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY) : MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v); if (destino == null) throw new IOException("galería"); sale = a.getContentResolver().openOutputStream(destino);
    }
    @JavascriptInterface public synchronized void trozo(String b64) throws IOException { sale.write(Base64.decode(b64, Base64.DEFAULT)); }
    @JavascriptInterface public synchronized String cerrar() throws IOException {
        sale.close(); sale = null; if (destino == null) return ""; ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); a.getContentResolver().update(destino, v, null, null); String u = destino.toString(); destino = null; return u;
    }
    /** Abandona lo que quedó a medio escribir. */
    @JavascriptInterface public synchronized void soltar() { try { if (sale != null) sale.close(); } catch (IOException ignorada) { } sale = null; if (destino != null) a.getContentResolver().delete(destino, null, null); destino = null; }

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
    @JavascriptInterface public void decir(String t) { a.runOnUiThread(() -> Toast.makeText(a, t, Toast.LENGTH_SHORT).show()); }
}
