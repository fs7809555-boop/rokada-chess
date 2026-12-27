package dev.rokada.chess;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.res.AssetManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** A single local origin keeps saved games stable between releases. No network permission. */
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private WebView web;
    private BackupFiles files;
    private ProfileFile profile;
    private FrameLayout root;

    @Override @SuppressLint("SetJavaScriptEnabled")
    public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(0xff101028);
        web = new WebView(this);
        web.setBackgroundColor(0xff101028);
        web.setHorizontalScrollBarEnabled(false);
        web.setVerticalScrollBarEnabled(false);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebViewClient(new LocalAssets(getAssets()));
        web.addJavascriptInterface(new Device(), "RokadaNative");
        files = new BackupFiles(this, web);
        web.addJavascriptInterface(files, "RokadaFiles");
        profile = new ProfileFile(this, web);
        web.addJavascriptInterface(profile, "RokadaProfile");
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::onBackPressed);
        }
        web.loadUrl(HOME);
    }

    private static String mime(String name) {
        if (name.endsWith(".html")) return "text/html";
        if (name.endsWith(".js")) return "application/javascript";
        if (name.endsWith(".css")) return "text/css";
        if (name.endsWith(".wasm")) return "application/wasm";
        if (name.endsWith(".woff2")) return "font/woff2";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".webp")) return "image/webp";
        if (name.endsWith(".json")) return "application/json";
        return "text/plain";
    }

    static final class LocalAssets extends WebViewClient {
        private final AssetManager assets;
        LocalAssets(AssetManager assets) { this.assets = assets; }

        @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest req) {
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest req) {
            Uri url = req.getUrl();
            String path = url.getPath();
            if (HOST.equals(url.getAuthority()) && "https".equals(url.getScheme())
                    && path != null && path.startsWith("/") && !path.contains("..")
                    && !path.contains("\\") && req.getMethod().equals("GET")) {
                String name = path.length() == 1 ? "index.html" : path.substring(1);
                try {
                    InputStream body = assets.open(name, AssetManager.ACCESS_STREAMING);
                    String type = mime(name);
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-store");
                    headers.put("X-Content-Type-Options", "nosniff");
                    headers.put("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; frame-src 'none'; base-uri 'none'; object-src 'none'");
                    String encoding = type.startsWith("text/") || type.equals("application/javascript") ? "UTF-8" : null;
                    return new WebResourceResponse(type, encoding, 200, "OK", headers, body);
                } catch (IOException ignored) { }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                null, new ByteArrayInputStream(new byte[0]));
        }
    }

    public final class Device {
        @JavascriptInterface public void share(String text) {
            if (text == null || text.length() > 200000) return;
            runOnUiThread(() -> {
                Intent share = new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(share, "Поделиться партией"));
            });
        }
        // Page-initiated navigation is blocked, including location.reload on some
        // WebViews. Reload only the bundled entry point after a confirmed import.
        @JavascriptInterface public void restart() {
            runOnUiThread(() -> {
                if (!isFinishing() && !isDestroyed()) web.loadUrl(HOME);
            });
        }
        @JavascriptInterface public void keepAwake(boolean active) {
            runOnUiThread(() -> web.setKeepScreenOn(active));
        }
        @JavascriptInterface public boolean night() {
            return (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        }
        @JavascriptInterface public void bars(String value, boolean light) {
            if (value == null || !value.matches("#[0-9a-fA-F]{6}")) return;
            final int color = android.graphics.Color.parseColor(value);
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                root.setBackgroundColor(color);
                web.setBackgroundColor(color);
                if (Build.VERSION.SDK_INT < 35) {
                    getWindow().setStatusBarColor(color);
                    getWindow().setNavigationBarColor(color);
                }
                if (Build.VERSION.SDK_INT >= 30) {
                    android.view.WindowInsetsController controller = getWindow().getInsetsController();
                    int flags = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    if (controller != null) controller.setSystemBarsAppearance(light ? flags : 0, flags);
                } else {
                    android.view.View decor = getWindow().getDecorView();
                    int flags = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                        | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    int current = decor.getSystemUiVisibility();
                    decor.setSystemUiVisibility(light ? current | flags : current & ~flags);
                }
            });
        }
        @JavascriptInterface public void pulse() {
            runOnUiThread(() -> web.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP));
        }
        @JavascriptInterface public void close() {
            runOnUiThread(() -> moveTaskToBack(true));
        }
    }

    @Override public void onConfigurationChanged(android.content.res.Configuration config) {
        super.onConfigurationChanged(config);
        if (web != null) web.evaluateJavascript("window.dispatchEvent(new Event('rokada-system-theme'))", null);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        files.handle(requestCode, resultCode, data);
        profile.handle(requestCode, resultCode, data);
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("if (window.rokadaBack) window.rokadaBack(); else RokadaNative.close()", null);
    }

    @Override protected void onPause() {
        web.evaluateJavascript("if (window.rokadaSuspend) window.rokadaSuspend()", null);
        web.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }
    @Override protected void onDestroy() {
        profile.close();
        web.removeJavascriptInterface("RokadaProfile");
        web.removeJavascriptInterface("RokadaFiles");
        web.removeJavascriptInterface("RokadaNative");
        web.destroy();
        super.onDestroy();
    }
}
