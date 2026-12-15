package de.leon.officehome.mobil;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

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
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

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
    public void installieren(PluginCall call) {
        String adresse = call.getString("url");
        if (adresse == null || !adresse.startsWith("https://")) { call.reject("Ungültige Adresse"); return; }
        call.setKeepAlive(true);
        new Thread(() -> {
            try {
                File ziel = new File(getContext().getCacheDir(), "update.apk");
                HttpURLConnection c = null;
                URL url = new URL(adresse);
                for (int i = 0; i < 6; i++) { // Weiterleitungen von GitHub selbst folgen
                    c = (HttpURLConnection) url.openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(60000);
                    int code = c.getResponseCode();
                    if (code >= 300 && code < 400) {
                        url = new URL(url, c.getHeaderField("Location"));
                        if (!"https".equals(url.getProtocol())) throw new Exception("Unsichere Weiterleitung");
                        c.disconnect(); continue;
                    }
                    if (code != 200) throw new Exception("HTTP " + code);
                    break;
                }
                long gesamt = c.getContentLengthLong(), geladen = 0; int letzt = -1;
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(ziel)) {
                    byte[] buf = new byte[65536]; int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n); geladen += n;
                        int p = gesamt > 0 ? (int) (geladen * 100 / gesamt) : -1;
                        if (p != letzt) { letzt = p; JSObject e = new JSObject(); e.put("prozent", p); notifyListeners("fortschritt", e); }
                    }
                }
                c.disconnect();
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", ziel);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "Download fehlgeschlagen" : e.getMessage());
            }
        }).start();
    }
}
