package com.haqstudio.murajaahku;

import android.content.Intent;
import android.provider.Settings;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Opens this app's own notification settings: once refused twice, Android no longer asks. */
@CapacitorPlugin(name = "PhoneSettings")
public class PhoneSettingsPlugin extends Plugin {

    @PluginMethod
    public void openNotifications(PluginCall call) {
        try {
            getActivity()
                .startActivity(
                    new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
                );
            call.resolve();
        } catch (Exception e) {
            call.reject("No notification settings", e);
        }
    }
}
