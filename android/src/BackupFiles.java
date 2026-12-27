package dev.rokada.chess;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Storage Access Framework. Only the document chosen by the user is accessible.
 * File contents stay out of JavaScript source and are copied in small chunks.
 */
public final class BackupFiles {
    private static final int WRITE = 8191, READ = 8192, LIMIT = 6 * 1024 * 1024;
    private final Activity host;
    private final WebView view;
    private final StringBuilder outgoing = new StringBuilder();
    private volatile String incoming = "";
    private volatile byte[] pending;

    BackupFiles(Activity host, WebView view) {
        this.host = host;
        this.view = view;
    }

    @JavascriptInterface public synchronized void clear() {
        outgoing.setLength(0);
        incoming = "";
    }
    @JavascriptInterface public synchronized boolean addChunk(String piece) {
        if (piece == null || piece.length() > 32768 || outgoing.length() + piece.length() > LIMIT)
            return false;
        outgoing.append(piece);
        return true;
    }
    @JavascriptInterface public String readChunk(int offset) {
        String data = incoming;
        if (offset < 0 || offset >= data.length()) return "";
        int end = Math.min(data.length(), offset + 32768);
        if (end < data.length() && Character.isHighSurrogate(data.charAt(end - 1))) end--;
        return data.substring(offset, end);
    }
    @JavascriptInterface public synchronized void save() {
        byte[] content = outgoing.toString().getBytes(StandardCharsets.UTF_8);
        clear();
        if (content.length == 0 || content.length > LIMIT) { complete("error"); return; }
        pending = content;
        String date = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(new Date());
        choose(new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .putExtra(Intent.EXTRA_TITLE, "rokada-" + date + ".json"), WRITE);
    }
    @JavascriptInterface public void load() {
        choose(new Intent(Intent.ACTION_OPEN_DOCUMENT), READ);
    }
    private void choose(Intent action, int code) {
        host.runOnUiThread(() -> {
            try {
                action.addCategory(Intent.CATEGORY_OPENABLE);
                action.setType("application/json");
                action.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
                host.startActivityForResult(action, code);
            } catch (RuntimeException e) { complete("error"); }
        });
    }
    private void complete(String status) {
        pending = null;
        host.runOnUiThread(() -> {
            if (!host.isDestroyed() && !host.isFinishing())
                view.evaluateJavascript("window.rokadaFileResult && window.rokadaFileResult('" + status + "')", null);
        });
    }
    void handle(int code, int resultCode, Intent result) {
        if (code != READ && code != WRITE) return;
        if (resultCode != Activity.RESULT_OK || result == null) { complete("cancel"); return; }
        final Uri target = result.getData();
        if (target == null || !"content".equals(target.getScheme())) { complete("error"); return; }
        final byte[] payload = pending;
        new Thread(() -> {
            try {
                if (code == WRITE) {
                    if (payload == null) throw new IOException();
                    try (OutputStream out = host.getContentResolver().openOutputStream(target, "wt")) {
                        if (out == null) throw new IOException();
                        out.write(payload);
                    }
                    complete("saved");
                } else {
                    ByteArrayOutputStream data = new ByteArrayOutputStream();
                    try (InputStream in = host.getContentResolver().openInputStream(target)) {
                        if (in == null) throw new IOException();
                        byte[] buffer = new byte[16384];
                        int n;
                        while ((n = in.read(buffer)) != -1) {
                            if (n + data.size() > LIMIT) throw new IOException();
                            data.write(buffer, 0, n);
                        }
                    }
                    incoming = data.toString("UTF-8");
                    complete("ready");
                }
            } catch (IOException | RuntimeException e) { complete("error"); }
        }, "rokada-documents").start();
    }
}
