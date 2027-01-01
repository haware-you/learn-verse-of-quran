package com.haqstudio.murajaahku;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Downloads a newer version of this app and hands it to Android's own installer, which asks the
 * person and refuses a file that was not signed with this app's key. The address is fixed here,
 * so the web side can choose a version number and nothing else.
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

    private static final String RELEASES = "https://github.com/haware-you/learn-verse-of-quran/releases/download/v";
    private static final long MAX_BYTES = 100L * 1024 * 1024;

    @PluginMethod
    public void allowed(PluginCall call) {
        call.resolve(new JSObject().put("allowed", getContext().getPackageManager().canRequestPackageInstalls()));
    }

    /** Android's own switch for "install unknown apps", for this app. */
    @PluginMethod
    public void openSettings(PluginCall call) {
        try {
            Uri self = Uri.parse("package:" + getContext().getPackageName());
            getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, self));
            call.resolve();
        } catch (Exception e) {
            call.reject("No settings", e);
        }
    }

    @PluginMethod
    public void install(PluginCall call) {
        String version = call.getString("version", "");
        if (!version.matches("\\d{1,4}\\.\\d{1,4}\\.\\d{1,4}")) {
            call.reject("Not a version");
            return;
        }
        // Not on the plugin thread: saving progress has to keep working meanwhile.
        new Thread(() -> {
            try {
                File folder = new File(getContext().getCacheDir(), "update");
                File apk = new File(folder, "MurajaahKu-" + version + ".apk");
                // Still there when the installer was closed without installing.
                if (!isNewer(apk)) {
                    clear(folder);
                    download(RELEASES + version + "/MurajaahKu.apk", apk);
                    if (!isNewer(apk)) {
                        clear(folder);
                        throw new IOException("Not a newer version of this app");
                    }
                }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                Intent open = new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getActivity().startActivity(open);
                call.resolve();
            } catch (Exception e) {
                call.reject("Update failed", e);
            }
        }).start();
    }

    private void clear(File folder) throws IOException {
        File[] old = folder.listFiles();
        if (old != null) for (File f : old) f.delete();
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("No room");
    }

    private void download(String address, File to) throws IOException {
        HttpURLConnection http = (HttpURLConnection) new URL(address).openConnection();
        http.setConnectTimeout(15000);
        http.setReadTimeout(20000);
        try {
            if (http.getResponseCode() != 200) throw new IOException("HTTP " + http.getResponseCode());
            long size = http.getContentLengthLong();
            long done = 0;
            int shown = -1;
            byte[] part = new byte[64 * 1024];
            try (InputStream in = http.getInputStream(); OutputStream out = new FileOutputStream(to)) {
                for (int n; (n = in.read(part)) > 0;) {
                    out.write(part, 0, n);
                    done += n;
                    if (done > MAX_BYTES) throw new IOException("Too large");
                    int percent = size > 0 ? (int) ((done * 100) / size) : 0;
                    if (percent != shown) notifyListeners("progress", new JSObject().put("percent", shown = percent));
                }
            }
            if (size > 0 && done != size) throw new IOException("Cut off");
        } finally {
            http.disconnect();
        }
    }

    private boolean isNewer(File apk) throws PackageManager.NameNotFoundException {
        if (!apk.isFile()) return false;
        PackageManager pm = getContext().getPackageManager();
        PackageInfo found = pm.getPackageArchiveInfo(apk.getPath(), 0);
        PackageInfo mine = pm.getPackageInfo(getContext().getPackageName(), 0);
        return (
            found != null &&
            found.packageName.equals(mine.packageName) &&
            PackageInfoCompat.getLongVersionCode(found) > PackageInfoCompat.getLongVersionCode(mine)
        );
    }
}
