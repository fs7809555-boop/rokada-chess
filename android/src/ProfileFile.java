package dev.rokada.chess;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.GZIPOutputStream;
import org.json.JSONObject;

/** One user-selected document. No broad storage or network permission.
 * The private link never travels in the exported profile. */
public final class ProfileFile {
    private static final int CREATE = 8193, LIMIT = 6 * 1024 * 1024;
    private static final int RW = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private final Activity host;
    private final WebView view;
    private final ContentResolver resolver;
    private final SharedPreferences link;
    private final ExecutorService writer = Executors.newSingleThreadExecutor();
    private final StringBuilder transfer = new StringBuilder();
    private String pending;
    private volatile long generation;
    private volatile boolean closed;

    ProfileFile(Activity host, WebView view) {
        this.host = host;
        this.view = view;
        resolver = host.getContentResolver();
        link = host.getSharedPreferences("portable-profile", Activity.MODE_PRIVATE);
    }
    @JavascriptInterface public String info() {
        JSONObject out = new JSONObject();
        try {
            out.put("enabled", link.contains("uri"));
            out.put("name", link.getString("name", ""));
            out.put("at", link.getLong("at", 0));
            out.put("bytes", link.getInt("bytes", 0));
            out.put("error", link.getString("error", ""));
        } catch (org.json.JSONException ignored) { }
        return out.toString();
    }
    @JavascriptInterface public synchronized void clear() { transfer.setLength(0); }
    @JavascriptInterface public synchronized boolean append(String part) {
        if (part == null || part.length() > 32768 || transfer.length() + part.length() > LIMIT) return false;
        transfer.append(part);
        return true;
    }
    private synchronized String take() {
        String result = transfer.toString();
        clear();
        return result;
    }
    @JavascriptInterface public void connect() {
        final String text = take();
        host.runOnUiThread(() -> {
            if (pending != null || link.contains("uri") || text.isEmpty()) { signal("error"); return; }
            pending = text;
            Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .setType("application/json").addCategory(Intent.CATEGORY_OPENABLE)
                .addFlags(RW | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
                .putExtra(Intent.EXTRA_LOCAL_ONLY, true)
                .putExtra(Intent.EXTRA_TITLE, "rokada-profile.json");
            try { host.startActivityForResult(create, CREATE); }
            catch (RuntimeException ex) { pending = null; signal("error"); }
        });
    }
    void handle(int code, int resultCode, Intent result) {
        if (code != CREATE) return;
        final String text = pending;
        pending = null;
        if (resultCode != Activity.RESULT_OK || result == null) { signal("cancel"); return; }
        final Uri target = result.getData();
        if (target == null || !"content".equals(target.getScheme()) || text == null) { signal("error"); return; }
        enqueue(target, text, true);
    }
    @JavascriptInterface public void update() {
        final String uri = link.getString("uri", null);
        final String text = take();
        if (uri == null || text.isEmpty()) { signal("error"); return; }
        enqueue(Uri.parse(uri), text, false);
    }
    private String displayName(Uri target) {
        String[] columns = new String[]{OpenableColumns.DISPLAY_NAME};
        try (Cursor cursor = resolver.query(target, columns, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && !cursor.isNull(0)) return cursor.getString(0);
        } catch (RuntimeException ignored) { }
        return "rokada-profile.json";
    }
    private static byte[] compact(String text) throws IOException {
        byte[] raw = text.getBytes(StandardCharsets.UTF_8);
        if (raw.length > LIMIT) throw new IOException();
        ByteArrayOutputStream zip = new ByteArrayOutputStream();
        try (GZIPOutputStream stream = new GZIPOutputStream(zip)) { stream.write(raw); }
        String b64 = Base64.encodeToString(zip.toByteArray(), Base64.NO_WRAP);
        String out = "{\"app\":\"Rokada\",\"format\":2,\"codec\":\"gzip+base64\",\"data\":\"" + b64 + "\"}";
        if (out.length() > LIMIT) throw new IOException();
        return out.getBytes(StandardCharsets.US_ASCII);
    }
    private static String hash(byte[] bytes) {
        try {
            return Base64.encodeToString(MessageDigest.getInstance("SHA-256").digest(bytes), Base64.NO_WRAP);
        } catch (java.security.NoSuchAlgorithmException impossible) { throw new AssertionError(impossible); }
    }
    private byte[] read(Uri uri) throws IOException {
        try (InputStream input = resolver.openInputStream(uri)) {
            if (input == null) throw new IOException();
            byte[] buf = new byte[16384];
            ByteArrayOutputStream result = new ByteArrayOutputStream();
            int len;
            while ((len = input.read(buf)) != -1) {
                if (result.size() + len > LIMIT) throw new IOException();
                result.write(buf, 0, len);
            }
            return result.toByteArray();
        }
    }
    private void write(Uri target, byte[] payload) throws IOException {
        try (OutputStream out = resolver.openOutputStream(target, "wt")) {
            if (out == null) throw new IOException();
            out.write(payload);
            out.flush();
        }
    }
    private void enqueue(Uri target, String text, boolean first) {
        final long version = generation;
        if (closed) return;
        writer.execute(() -> {
            if (version != generation) return;
            try {
                byte[] next = compact(text);
                if (first) resolver.takePersistableUriPermission(target, RW);
                byte[] previous = read(target);
                // Never overwrite an external edit, a different file or a document
                // selected for another backup. Ask for a new file instead.
                if (first ? previous.length != 0 : !hash(previous).equals(link.getString("hash", ""))) {
                    if (first) release(target);
                    failure("changed", version);
                    return;
                }
                String label = first ? displayName(target) : link.getString("name", "rokada-profile.json");
                if (version != generation) { if (first) release(target); return; }
                try {
                    write(target, next);
                    if (!java.util.Arrays.equals(next, read(target))) throw new IOException();
                } catch (IOException | RuntimeException e) {
                    if (previous.length > 0) {
                        try { write(target, previous); } catch (IOException | RuntimeException ignored) { }
                    }
                    throw e;
                }
                synchronized (this) {
                    if (version != generation) { if (first) release(target); return; }
                    link.edit().putString("uri", target.toString()).putString("name", label)
                        .putLong("at", System.currentTimeMillis()).putInt("bytes", next.length)
                        .putString("hash", hash(next)).remove("error").apply();
                }
                signal("saved");
            } catch (IOException | RuntimeException e) {
                if (first) release(target);
                failure("error", version);
            }
        });
    }
    private synchronized void failure(String reason, long version) {
        if (generation != version) return;
        link.edit().putString("error", reason).apply();
        signal(reason);
    }
    private void signal(String status) {
        host.runOnUiThread(() -> {
            if (!closed && !host.isFinishing() && !host.isDestroyed())
                view.evaluateJavascript("window.rokadaProfileResult && window.rokadaProfileResult('" + status + "')", null);
        });
    }
    private void release(Uri target) {
        try { resolver.releasePersistableUriPermission(target, RW); }
        catch (RuntimeException ignored) { }
    }
    @JavascriptInterface public synchronized void disconnect() {
        ++generation;
        String old = link.getString("uri", null);
        link.edit().clear().apply();
        if (old != null && !closed) writer.execute(() -> release(Uri.parse(old)));
    }
    void close() {
        closed = true;
        writer.shutdown();
    }
}
