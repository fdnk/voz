package dev.fdnk.voz;

import android.content.*;
import android.net.Uri;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.json.*;

/** Recuerda el video en curso, para retomarlo si Android cierra la app por falta de memoria. */
final class Proyecto {
    static File carpeta(Context c) { File f = new File(c.getNoBackupFilesDir(), "trabajo"); f.mkdirs(); return f; }
    private static File ficha(Context c) { return new File(carpeta(c), "proyecto.json"); }
    static boolean hay(Context c) { return ficha(c).exists(); }

    static synchronized void anotar(Context c, String json, Uri video) { try { escribir(c, new JSONObject(json).put("uri", String.valueOf(video))); } catch (JSONException | IOException e) { android.util.Log.w("Voz", "no pude anotar", e); } }
    private static void escribir(Context c, JSONObject o) throws IOException { File n = new File(carpeta(c), "proyecto.tmp"); Files.write(n.toPath(), o.toString().getBytes(StandardCharsets.UTF_8)); if (!n.renameTo(ficha(c))) throw new IOException("proyecto"); }

    /** Lo anotado, más "limpio" (la limpieza terminó) y "perdido" (ya no se puede abrir el video). null si no hay nada que retomar. */
    static synchronized JSONObject leer(Context c) {
        try {
            if (!hay(c) || !new File(carpeta(c), "entrada.f32").exists()) return null;
            JSONObject o = new JSONObject(new String(Files.readAllBytes(ficha(c).toPath()), StandardCharsets.UTF_8));
            // Si retomarlo cierra la app una y otra vez, se descarta: si no, no habría forma de salir.
            int veces = o.optInt("intentos") + 1; if (veces > 3) { olvidar(c); return null; } escribir(c, o.put("intentos", veces));
            if (!abre(c, o.optString("guardado"))) o.remove("guardado");
            return o.put("limpio", limpio(c)).put("perdido", !abre(c, o.optString("uri")));
        } catch (JSONException | IOException e) { olvidar(c); return null; }
    }
    private static boolean abre(Context c, String uri) { if (uri.isEmpty() || uri.equals("null")) return false; try (InputStream i = c.getContentResolver().openInputStream(Uri.parse(uri))) { return i != null; } catch (IOException | RuntimeException e) { return false; } }
    private static boolean limpio(Context c) throws IOException {
        File d = carpeta(c), m = new File(d, "tramos.bin"); long n = new File(d, "entrada.f32").length(); if (!m.exists() || new File(d, "limpio.f32").length() != n || m.length() != Limpiar.tramos((int) (n / 4))) return false;
        for (byte b : Files.readAllBytes(m.toPath())) if (b == 0) return false; return true;
    }
    static synchronized void olvidar(Context c) { for (String f : new String[]{"proyecto.json", "tramos.bin", "limpio.f32", "entrada.f32"}) new File(carpeta(c), f).delete(); }
}
