package dev.fdnk.voz;

import android.content.*;
import android.graphics.Bitmap;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.*;
import org.json.*;

/**
 * Cada video o audio tiene su carpeta con el sonido original, el limpio y los ajustes. Sirve para el historial
 * y para retomar si Android cierra la app por falta de memoria. "actual" es el que está abierto.
 */
final class Proyecto {
    static final int MAXIMO = 20; static final long ESPACIO = 1_000_000_000L, LIBRE = 500_000_000L;
    static File raiz(Context c) { File f = new File(c.getNoBackupFilesDir(), "trabajo"); f.mkdirs(); return f; }
    private static SharedPreferences notas(Context c) { return c.getSharedPreferences("proyecto", 0); }
    private static void elegir(Context c, String id) { SharedPreferences.Editor e = notas(c).edit(); (id == null ? e.remove("actual") : e.putString("actual", id)).commit(); }
    static synchronized File carpeta(Context c) { File f = new File(raiz(c), notas(c).getString("actual", "nuevo")); f.mkdirs(); return f; }
    static boolean hay(Context c) { return new File(carpeta(c), "proyecto.json").exists(); }
    /** Del más nuevo al más viejo: el nombre es la fecha en que se creó. */
    private static List<File> todos(Context c) { File[] l = raiz(c).listFiles(f -> f.isDirectory() && f.getName().matches("\\d+")); List<File> r = new ArrayList<>(l == null ? List.of() : Arrays.asList(l)); r.sort(Comparator.comparing(File::getName).reversed()); return r; }

    /** Empieza uno nuevo. Descarta los que quedaron sin terminar y, si hace falta lugar, los más viejos. */
    static synchronized void nuevo(Context c) {
        List<File> l = new ArrayList<>(); long peso = 0; for (File d : todos(c)) if (terminado(d)) { l.add(d); peso += peso(d); } else borrar(d);
        while (!l.isEmpty() && (l.size() >= MAXIMO || peso > ESPACIO || raiz(c).getUsableSpace() < LIBRE)) { File d = l.remove(l.size() - 1); peso -= peso(d); borrar(d); }
        elegir(c, String.valueOf(System.currentTimeMillis()));
    }
    static synchronized void anotar(Context c, String json, Uri video) {
        File d = carpeta(c); try { JSONObject o = new JSONObject(json).put("uri", String.valueOf(video)); escribir(d, o); if (o.optString("tipo").startsWith("video") && video != null) miniatura(c.getApplicationContext(), new File(d, "mini.jpg"), video); } catch (JSONException | IOException e) { android.util.Log.w("Voz", "no pude anotar", e); }
    }
    private static void escribir(File d, JSONObject o) throws IOException { File n = new File(d, "proyecto.tmp"); Files.write(n.toPath(), o.toString().getBytes(StandardCharsets.UTF_8)); if (!n.renameTo(new File(d, "proyecto.json"))) throw new IOException("proyecto"); }
    private static JSONObject ficha(File d) { try { return new JSONObject(new String(Files.readAllBytes(new File(d, "proyecto.json").toPath()), StandardCharsets.UTF_8)); } catch (JSONException | IOException e) { return null; } }
    private static void miniatura(Context c, File m, Uri video) throws IOException {
        if (!m.createNewFile()) return;
        new Thread(() -> { try (MediaMetadataRetriever r = new MediaMetadataRetriever(); OutputStream o = new FileOutputStream(m)) { r.setDataSource(c, video); Bitmap b = r.getScaledFrameAtTime(0, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, 192, 192); if (b != null) b.compress(Bitmap.CompressFormat.JPEG, 80, o); } catch (IOException | RuntimeException e) { android.util.Log.w("Voz", "sin miniatura", e); } }, "miniatura").start();
    }

    /** El abierto, más "limpio" (la limpieza terminó) y "perdido" (ya no se puede abrir el archivo). null si no hay nada que retomar. */
    static synchronized JSONObject leer(Context c) {
        File d = carpeta(c); JSONObject o = ficha(d); if (o == null || !new File(d, "entrada.f32").exists()) return null;
        try {
            boolean limpio = limpio(d); if (!abre(c, o.optString("guardado"))) o.remove("guardado");
            // Si ya no hay permiso para abrir el original, el video guardado tiene la misma imagen.
            if (!abre(c, o.optString("uri"))) { if (o.has("guardado")) o.put("uri", o.getString("guardado")); else return o.put("limpio", limpio).put("perdido", true); }
            // Si abrirlo cierra la app una y otra vez, no se insiste: si no, no habría forma de salir.
            int veces = o.optInt("intentos") + 1; if (veces > 3) { o.remove("intentos"); escribir(d, o); dejar(c); return null; } escribir(d, o.put("intentos", veces));
            return o.put("limpio", limpio).put("perdido", false);
        } catch (JSONException | IOException e) { android.util.Log.w("Voz", "no pude leer", e); return null; }
    }
    /** Si ese archivo ya se limpió, o quedó a medias, lo abre. */
    static synchronized JSONObject buscar(Context c, String nombre, long tam) { for (File d : todos(c)) { JSONObject o = ficha(d); if (o != null && o.optLong("tam") == tam && o.optString("nombre").equals(nombre)) return abrir(c, d.getName()); } return null; }
    static synchronized JSONObject abrir(Context c, String id) { elegir(c, id); return leer(c); }
    /** Cierra el abierto. Si estaba terminado queda en el historial; si no, se descarta. */
    static synchronized void dejar(Context c) { File d = carpeta(c); if (!terminado(d)) borrar(d); elegir(c, null); }
    static synchronized void quitar(Context c, String id) { for (File d : todos(c)) if (d.getName().equals(id)) borrar(d); }
    static synchronized JSONArray historial(Context c) {
        JSONArray r = new JSONArray(); for (File d : todos(c)) if (terminado(d)) try { JSONObject o = ficha(d); r.put(new JSONObject().put("id", d.getName()).put("nombre", o.optString("nombre")).put("video", o.optString("tipo").startsWith("video")).put("dur", new File(d, "limpio.f32").length() / 4 / 48000.0).put("guardado", abre(c, o.optString("guardado")))); } catch (JSONException ignorada) { } return r;
    }

    private static boolean abre(Context c, String uri) { if (uri.isEmpty() || uri.equals("null")) return false; try (InputStream i = c.getContentResolver().openInputStream(Uri.parse(uri))) { return i != null; } catch (IOException | RuntimeException e) { return false; } }
    private static boolean limpio(File d) {
        File m = new File(d, "tramos.bin"); long n = new File(d, "entrada.f32").length(); if (n == 0 || !m.exists() || new File(d, "limpio.f32").length() != n || m.length() != Limpiar.tramos((int) (n / 4))) return false;
        try { for (byte b : Files.readAllBytes(m.toPath())) if (b == 0) return false; return true; } catch (IOException e) { return false; }
    }
    /** Limpio y con sus ajustes: se llegó a mostrar. */
    private static boolean terminado(File d) { JSONObject o = ficha(d); return o != null && o.has("E") && limpio(d); }
    private static long peso(File d) { long n = 0; File[] l = d.listFiles(); if (l != null) for (File f : l) n += f.length(); return n; }
    private static void borrar(File d) { File[] l = d.listFiles(); if (l != null) for (File f : l) f.delete(); d.delete(); }
}
