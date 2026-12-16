package de.leon.officehome.mobil;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Base64;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * App-Update: lädt eine neue APK (GitHub-Release) in den Cache und öffnet die Android-Installation.
 * Installiert wird nie still – Android fragt den Nutzer immer selbst.
 *
 * Ab 2.23 (Download-Ring): laden() und oeffnen() sind getrennt.
 *  - laden({url}) lädt nach cache/update.apk (erst als .part, erst vollständig umbenannt), Ereignis „fortschritt“ {prozent}.
 *  - abbrechen() bricht einen laufenden Download ab (laden() endet dann mit Code ABGEBROCHEN).
 *  - oeffnen() öffnet die heruntergeladene Datei in der Android-Installation (Antippen auf ✓).
 *  - installieren({url}) = laden + oeffnen (Weg bis 2.22, bleibt erhalten).
 *
 * Ab 2.26: teilen({name, daten (Base64), typ}) legt die Datei in cache/teilen/ und öffnet das Android-Teilen-Fenster
 * (z. B. Dienstplan-PDF, Stundennachweis).
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

    private final Object sperre = new Object();
    private volatile boolean laeuft = false;
    private volatile boolean abbruch = false;
    private volatile HttpURLConnection verbindung = null;

    private static class Abgebrochen extends Exception {
        Abgebrochen() { super("abgebrochen"); }
    }

    @PluginMethod
    public void darfInstallieren(PluginCall call) {
        JSObject r = new JSObject();
        r.put("erlaubt", Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(r);
    }

    @PluginMethod
    public void erlaubnisOeffnen(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    @PluginMethod
    public void laden(PluginCall call) {
        starten(call, false);
    }

    @PluginMethod
    public void installieren(PluginCall call) {
        starten(call, true);
    }

    @PluginMethod
    public void abbrechen(PluginCall call) {
        JSObject r = new JSObject();
        r.put("lief", laeuft);
        if (laeuft) {
            abbruch = true;
            HttpURLConnection c = verbindung;
            if (c != null) {
                try { c.disconnect(); } catch (Exception ignored) { }
            }
        }
        call.resolve(r);
    }

    @PluginMethod
    public void oeffnen(PluginCall call) {
        File apk = new File(getContext().getCacheDir(), "update.apk");
        if (laeuft || !apk.isFile() || apk.length() == 0) { call.reject("Keine fertige Datei"); return; }
        try {
            installationOeffnen(apk);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "Installation nicht möglich" : e.getMessage());
        }
    }

    private void starten(PluginCall call, boolean danachOeffnen) {
        String adresse = call.getString("url");
        if (adresse == null || !adresse.startsWith("https://")) { call.reject("Ungültige Adresse"); return; }
        synchronized (sperre) {
            if (laeuft) { call.reject("Download läuft schon"); return; }
            laeuft = true;
            abbruch = false;
        }
        new Thread(() -> {
            try {
                File apk = herunterladen(adresse);
                laeuft = false;
                if (danachOeffnen) installationOeffnen(apk);
                JSObject r = new JSObject();
                r.put("ok", true);
                call.resolve(r);
            } catch (Abgebrochen e) {
                call.reject("abgebrochen", "ABGEBROCHEN");
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "Download fehlgeschlagen" : e.getMessage());
            } finally {
                verbindung = null;
                laeuft = false;
            }
        }).start();
    }

    private File herunterladen(String adresse) throws Exception {
        File ziel = new File(getContext().getCacheDir(), "update.apk");
        File teil = new File(getContext().getCacheDir(), "update.apk.part");
        if (ziel.exists()) ziel.delete();
        HttpURLConnection c = null;
        try {
            URL url = new URL(adresse);
            for (int i = 0; ; i++) { // Weiterleitungen von GitHub selbst folgen
                if (i >= 6) throw new Exception("Zu viele Weiterleitungen");
                if (abbruch) throw new Abgebrochen();
                c = (HttpURLConnection) url.openConnection();
                verbindung = c;
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(20000);
                c.setReadTimeout(60000);
                int code = c.getResponseCode();
                if (code >= 300 && code < 400) {
                    String ort = c.getHeaderField("Location");
                    if (ort == null) throw new Exception("Weiterleitung ohne Ziel");
                    url = new URL(url, ort);
                    if (!"https".equals(url.getProtocol())) throw new Exception("Unsichere Weiterleitung");
                    c.disconnect();
                    continue;
                }
                if (code != 200) throw new Exception("HTTP " + code);
                break;
            }
            long gesamt = c.getContentLengthLong(), geladen = 0;
            int letzt = -1;
            try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(teil)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) {
                    if (abbruch) throw new Abgebrochen();
                    out.write(buf, 0, n);
                    geladen += n;
                    int p = gesamt > 0 ? (int) (geladen * 100 / gesamt) : -1;
                    if (p != letzt) {
                        letzt = p;
                        JSObject e = new JSObject();
                        e.put("prozent", p);
                        notifyListeners("fortschritt", e);
                    }
                }
            }
            if (abbruch) throw new Abgebrochen();
            if (gesamt > 0 && geladen != gesamt) throw new Exception("Download unvollständig");
            if (!teil.renameTo(ziel)) throw new Exception("Datei konnte nicht gespeichert werden");
            return ziel;
        } catch (Exception e) {
            teil.delete();
            if (abbruch) throw new Abgebrochen();
            throw e;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    @PluginMethod
    public void teilen(PluginCall call) {
        String name = call.getString("name", "datei.pdf");
        String daten = call.getString("daten", "");
        String typ = call.getString("typ", "application/pdf");
        try {
            String sauber = name.replaceAll("[\\\\/:*?\"<>|]", "").trim();
            if (sauber.isEmpty()) sauber = "datei.pdf";
            File ordner = new File(getContext().getCacheDir(), "teilen");
            if (!ordner.exists() && !ordner.mkdirs()) throw new Exception("Ordner fehlt");
            File[] alt = ordner.listFiles();
            if (alt != null) for (File f : alt) f.delete();
            File ziel = new File(ordner, sauber);
            try (FileOutputStream out = new FileOutputStream(ziel)) { out.write(Base64.decode(daten, Base64.DEFAULT)); }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", ziel);
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType(typ);
            i.putExtra(Intent.EXTRA_STREAM, uri);
            i.putExtra(Intent.EXTRA_SUBJECT, sauber);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent wahl = Intent.createChooser(i, sauber);
            wahl.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getContext().startActivity(wahl);
            call.resolve();
        } catch (Exception e) {
            call.reject("Teilen nicht möglich: " + e.getMessage());
        }
    }

    private void installationOeffnen(File apk) {
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
    }
}
