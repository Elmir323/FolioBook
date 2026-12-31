package uz.elmir.shabash;

import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import java.util.zip.*;
import javax.net.ssl.HttpsURLConnection;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Only the official repository can supply assets. No caller-provided URLs or paths. */
final class Updates implements Closeable {
    private static final String RELEASE = "https://github.com/Elmir323/FolioBook/releases/";
    private final Context ctx;
    private final SharedPreferences prefs;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Runnable restart;
    private final Build bundled;
    private Build active, offered;
    private ZipFile zip;
    private String phase = "idle";
    private volatile int percent;
    private boolean trial, closed;

    private static final class Build {
        final long number;
        final int size;
        final String hash, json;
        Build(String json) throws Exception {
            this.json = json;
            JSONObject m = new JSONObject(json);
            number = m.getLong("build");
            hash = m.getString("sha256");
            size = m.getInt("size");
            if (!"uz.elmir.shabash".equals(m.getString("app")) || m.getInt("shell") != 2
                    || number < 1 || size <= 0 || size > 24*1024*1024 || !hash.matches("[0-9a-f]{64}"))
                throw new IOException("Incompatible build");
        }
    }
    private File archive(Build b) { return new File(ctx.getFilesDir(), "web-" + b.hash + ".zip"); }
    private static String read(InputStream input) throws IOException {
        try (InputStream in = input; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] block = new byte[1024];
            for (int n; (n=in.read(block)) != -1; ) {
                if (out.size()+n > 4096) throw new IOException();
                out.write(block,0,n);
            }
            return new String(out.toByteArray(), UTF_8);
        }
    }
    private Build saved(String key) {
        try { return new Build(prefs.getString(key, "")); } catch (Exception e) { return null; }
    }
    Updates(Context context, Runnable restart) throws Exception {
        ctx = context;
        this.restart = restart;
        prefs = ctx.getSharedPreferences("web-updates-v2", Context.MODE_PRIVATE);
        bundled = new Build(read(ctx.getAssets().open("build.json")));
        active = bundled;
        Build good = saved("good"), pending = saved("pending");
        if (good != null && good.number > active.number) {
            try {
                zip = new ZipFile(archive(good));
                active = good;
            } catch (IOException e) { prefs.edit().remove("good").commit(); }
        }
        // Never retry a candidate that exited before the library reached its ready state.
        if (pending != null) {
            boolean failed = prefs.getBoolean("testing",false);
            if (!failed && pending.number > active.number && archive(pending).isFile()
                    && prefs.edit().putBoolean("testing", true).commit()) {
                try {
                    ZipFile next = new ZipFile(archive(pending));
                    if (zip != null) zip.close();
                    zip = next;
                    active = pending;
                    trial = true;
                } catch (IOException e) { failed = true; }
            }
            if (!trial) {
                prefs.edit().remove("testing").remove("pending").putString("bad",pending.hash).commit();
                if (failed) phase = "rollback";
            }
        }
        File[] files = ctx.getFilesDir().listFiles();
        if (files != null) for (File f: files) {
            if (f.getName().startsWith("package-") && f.getName().endsWith(".part")) f.delete();
            if (f.getName().matches("web-[0-9a-f]{64}\\.zip") && !f.equals(archive(active))
                    && (good == null || !f.equals(archive(good)))) f.delete();
        }
    }
    synchronized InputStream asset(String path) throws IOException {
        if (zip == null) return ctx.getAssets().open(path);
        ZipEntry entry = zip.getEntry(path);
        if (entry == null) throw new FileNotFoundException();
        return zip.getInputStream(entry);
    }
    @JavascriptInterface public synchronized void healthy() {
        if (trial && prefs.edit().putString("good", active.json).remove("testing").remove("pending")
                .remove("bad").commit()) trial = false;
    }
    @JavascriptInterface public synchronized String status() {
        return "{\"phase\":\""+phase+"\",\"current\":"+active.number+",\"next\":"+
            (offered == null ? 0 : offered.number)+",\"percent\":"+percent+"}";
    }
    private static HttpsURLConnection request(String path) throws IOException {
        URL url = new URL(RELEASE + path);
        for (int i=0;i<5;i++) {
            String host = url.getHost();
            if (!"https".equals(url.getProtocol()) || !(host.equals("github.com")
                    || host.endsWith(".githubusercontent.com"))) throw new IOException("Redirect");
            HttpsURLConnection c = (HttpsURLConnection)url.openConnection();
            c.setConnectTimeout(10000);
            c.setReadTimeout(15000);
            c.setUseCaches(false);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent","Shabash-Android/2");
            c.setRequestProperty("Cache-Control","no-cache");
            c.setRequestProperty("Accept-Encoding","identity");
            int code=c.getResponseCode();
            if (code == 200) return c;
            String to = c.getHeaderField("Location");
            c.disconnect();
            if (code<300 || code>=400 || to==null) throw new IOException("HTTP "+code);
            url = new URL(url,to);
        }
        throw new IOException("Redirect limit");
    }
    @JavascriptInterface public synchronized void check() {
        if (closed || trial || busy() || staged()) return;
        phase="checking";
        io.execute(()->{
            HttpsURLConnection c=null;
            try {
                c=request("latest/download/build.json?t="+System.currentTimeMillis());
                Build candidate = new Build(read(c.getInputStream()));
                synchronized (this) {
                    offered=null;
                    if (candidate.number>active.number && !candidate.hash.equals(active.hash)
                            && !candidate.hash.equals(prefs.getString("bad",""))) offered=candidate;
                    phase = offered == null ? "current" : "available";
                }
            } catch (Exception e) { synchronized (this) { phase="offline"; } }
            finally { if (c!=null) c.disconnect(); }
        });
    }
    private boolean busy() { return phase.equals("checking") || phase.equals("loading"); }
    synchronized boolean staged() { return phase.equals("ready"); }
    @JavascriptInterface public synchronized void download() {
        if (closed || offered == null || busy() || staged()) return;
        final Build target = offered;
        phase="loading"; percent=0;
        io.execute(()->{
            File temp=null;
            HttpsURLConnection c=null;
            try {
                temp=File.createTempFile("package-", ".part",ctx.getFilesDir());
                c=request("download/shabash-"+target.number+"/library.zip");
                MessageDigest sha=MessageDigest.getInstance("SHA-256");
                int received=0;
                try (InputStream in=c.getInputStream(); FileOutputStream out=new FileOutputStream(temp)) {
                    byte[] buffer=new byte[32768];
                    for (int n; (n=in.read(buffer))!=-1; ) {
                        received+=n;
                        if (received>target.size || Thread.currentThread().isInterrupted()) throw new IOException();
                        sha.update(buffer,0,n);
                        out.write(buffer,0,n);
                        percent=(int)(received*98L/target.size);
                    }
                    out.getFD().sync();
                }
                StringBuilder digest=new StringBuilder();
                for(byte b:sha.digest()) digest.append(String.format(Locale.ROOT,"%02x", b&255));
                if (received!=target.size || !target.hash.equals(digest.toString())) throw new IOException();
                try (ZipFile contents = new ZipFile(temp)) {
                    if (contents.getEntry("index.html")==null || contents.size()>512) throw new IOException();
                    long length=0;
                    Enumeration<? extends ZipEntry> all = contents.entries();
                    while (all.hasMoreElements()) {
                        ZipEntry f = all.nextElement();
                        length+=f.getSize();
                        if (f.getSize()<0 || length>64L*1024*1024 || f.getName().contains("..")
                                || !f.getName().matches("[a-zA-Z0-9_./-]+")) throw new IOException();
                    }
                }
                synchronized (this) {
                    if (closed || !temp.renameTo(archive(target)) || !prefs.edit()
                        .putString("pending", target.json).remove("testing").commit()) throw new IOException();
                    percent=100;
                    phase="ready";
                }
            } catch (Exception e) { synchronized (this) { phase="error"; } }
            finally { if (temp!=null) temp.delete(); if (c!=null) c.disconnect(); }
        });
    }
    @JavascriptInterface public synchronized void restart() { if (!closed && staged()) restart.run(); }
    @Override public synchronized void close() {
        closed=true;
        io.shutdownNow();
        if (zip!=null) try { zip.close(); } catch(IOException ignored) {}
    }
}
