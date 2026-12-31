package dev.fdnk.voz;

import android.Manifest;
import android.content.*;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Insets;
import android.net.Uri;
import android.os.*;
import android.provider.OpenableColumns;
import android.util.Log;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import androidx.activity.*;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.webkit.WebViewAssetLoader;
import java.io.*;
import org.json.*;

/** Muestra la misma interfaz que la versión web; la limpieza, la galería y compartir los hace el teléfono. */
public final class MainActivity extends ComponentActivity implements Servicio.Escucha {
    static final String SITIO = "https://" + WebViewAssetLoader.DEFAULT_DOMAIN + "/";
    WebView web; private FrameLayout marco; private volatile boolean visible; private volatile Uri compartido; volatile Uri abierto; private Puente puente;
    /** Android recreó la pantalla: no es un pedido nuevo. */
    volatile boolean repetida; /** Lo compartido ya se abrió: si Android recrea la pantalla no se abre otra vez. */ volatile boolean atendido; private ValueCallback<Uri[]> espera; private ActivityResultLauncher<Intent> elegir; private ActivityResultLauncher<String> permiso;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        elegir = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> { Uri[] u = WebChromeClient.FileChooserParams.parseResult(r.getResultCode(), r.getData()); if (u != null && u.length > 0) { abierto = u[0]; try { getContentResolver().takePersistableUriPermission(u[0], Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (SecurityException ignorada) { } } if (espera != null) espera.onReceiveValue(u); espera = null; });
        permiso = registerForActivityResult(new ActivityResultContracts.RequestPermission(), si -> { });
        marco = new FrameLayout(this); marco.setBackgroundColor(getColor(R.color.fondo)); setContentView(marco);
        if (Build.VERSION.SDK_INT >= 30) { getWindow().setDecorFitsSystemWindows(false); marco.setOnApplyWindowInsetsListener((v, i) -> { Insets s = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); v.setPadding(s.left, s.top, s.right, s.bottom); return WindowInsets.CONSUMED; }); }
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) { @Override public void handleOnBackPressed() { web.evaluateJavascript("window.__atras?.() ?? false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); } });
        Servicio.escucha = this; boolean recientes = (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0; repetida = b != null || recientes; atendido = b == null ? recientes : b.getBoolean("atendido"); for (String f : new String[]{"entrada.f32", "limpio.f32"}) new File(getCacheDir(), "trabajo/" + f).delete(); // de versiones anteriores
        if (!atendido && (!repetida || !Proyecto.hay(this))) recibir(getIntent()); armar();
    }
    private void armar() {
        final WebViewAssetLoader sitio = new WebViewAssetLoader.Builder().addPathHandler("/trabajo/", r -> r.equals("limpio.f32") || r.equals("entrada.f32") ? archivo("application/octet-stream", () -> new FileInputStream(new File(Proyecto.carpeta(this), r))) : r.matches("\\d+/mini\\.jpg") ? archivo("image/jpeg", () -> new FileInputStream(new File(Proyecto.raiz(this), r))) : null)
            .addPathHandler("/compartido/", r -> abierto == null ? null : archivo("application/octet-stream", () -> getContentResolver().openInputStream(abierto)))
            .addPathHandler("/", r -> { String f = r.isEmpty() ? "index.html" : r; return archivo(tipo(f), () -> getAssets().open("www/" + f)); }).build();
        web = new WebView(this); web.setBackgroundColor(getColor(R.color.fondo)); WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(true); s.setTextZoom(Math.min(130, Math.round(getResources().getConfiguration().fontScale * 100)));
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return sitio.shouldInterceptRequest(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (r.getUrl().toString().startsWith(SITIO)) return false;
                if (r.hasGesture() && "https".equals(r.getUrl().getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException e) { Log.w("Voz", "no hay navegador"); } // los enlaces de "Acerca de" los abre el navegador
                return true;
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { Log.e("Voz", "la interfaz se cerró"); puente.soltar(); Resguardo.terminar(MainActivity.this); repetida = true; marco.removeView(v); v.destroy(); armar(); return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> c, FileChooserParams p) { if (espera != null) espera.onReceiveValue(null); espera = c; try { elegir.launch(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"video/*", "audio/*", "application/ogg"})); } catch (ActivityNotFoundException e) { espera = null; return false; } return true; }
            @Override public boolean onConsoleMessage(ConsoleMessage m) { Log.println(m.messageLevel() == ConsoleMessage.MessageLevel.ERROR ? Log.ERROR : Log.INFO, "Voz", m.message()); return true; }
        });
        web.addJavascriptInterface(puente = new Puente(this), "VozNativa"); marco.addView(web, new FrameLayout.LayoutParams(-1, -1)); web.loadUrl(SITIO + "index.html");
    }
    private interface Abre { InputStream ya() throws IOException; }
    private static WebResourceResponse archivo(String tipo, Abre a) { try { return new WebResourceResponse(tipo, tipo.startsWith("text/") ? "utf-8" : null, a.ya()); } catch (IOException | SecurityException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "No existe", null, new ByteArrayInputStream(new byte[0])); } }
    private static String tipo(String f) { return switch (f.substring(f.lastIndexOf('.') + 1)) { case "html" -> "text/html"; case "txt" -> "text/plain"; case "js" -> "text/javascript"; case "css" -> "text/css"; case "svg" -> "image/svg+xml"; case "png" -> "image/png"; case "woff2" -> "font/woff2"; case "wasm" -> "application/wasm"; case "webmanifest", "json" -> "application/json"; default -> "application/octet-stream"; }; }

    // Video que llega desde "Compartir" en la galería u otra app
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); if (recibir(i)) web.evaluateJavascript("window.__compartido?.()", null); }
    private boolean recibir(Intent i) { if (!Intent.ACTION_SEND.equals(i.getAction())) return false; Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM); if (u == null || !"content".equals(u.getScheme())) return false; compartido = u; atendido = false; return true; }
    String tomarCompartido() {
        Uri u = compartido; if (u == null) return ""; compartido = null; abierto = u; String n = "video", t = getContentResolver().getType(u);
        try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) { if (c != null && c.moveToFirst() && c.getString(0) != null) n = c.getString(0); } catch (RuntimeException ignorada) { }
        try { return new JSONObject().put("nombre", n).put("tipo", t == null ? "" : t).toString(); } catch (JSONException e) { return ""; }
    }
    void pedirAvisos() { if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) permiso.launch(Manifest.permission.POST_NOTIFICATIONS); }

    @Override public void llega(JSONObject m) { runOnUiThread(() -> web.evaluateJavascript("window.__nativo?.(" + m + ")", null)); }
    @Override public boolean visible() { return visible; }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putBoolean("atendido", atendido); }
    @Override protected void onStart() { super.onStart(); visible = true; getSystemService(android.app.NotificationManager.class).cancel(2); }
    @Override protected void onStop() { visible = false; web.evaluateJavascript("window.__oculta?.()", null); super.onStop(); }
    @Override protected void onDestroy() { if (Servicio.escucha == this) { Servicio.escucha = null; if (isFinishing()) Servicio.cancelar(); } puente.soltar(); Resguardo.terminar(this); web.destroy(); super.onDestroy(); }
}
