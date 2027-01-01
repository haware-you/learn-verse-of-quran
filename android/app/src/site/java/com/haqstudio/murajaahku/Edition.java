package com.haqstudio.murajaahku;

/** The edition downloaded from the website. Google Play does not update it, so it updates itself. */
final class Edition {

    static void register(MainActivity activity) {
        activity.registerPlugin(AppUpdatePlugin.class);
    }
}
