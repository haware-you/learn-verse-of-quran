import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  // PERMANENT once the app is on a store. Change it before the first upload or never.
  appId: "com.haqstudio.murajaahku",
  appName: "MurajaahKu",
  webDir: "dist",
  backgroundColor: "#3b4f80",
  // White clock and battery icons: the app is dark blue in day and night mode.
  plugins: {
    SystemBars: { style: "DARK" },
    LocalNotifications: { smallIcon: "ic_stat_lantern", iconColor: "#f5b83d" },
    // Without this the plugin refuses every Google sign-in.
    FirebaseAuthentication: { providers: ["google.com"] },
  },
};

export default config;
