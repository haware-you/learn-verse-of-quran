import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  // PERMANENT once the app is on a store. Change it before the first upload or never.
  appId: "com.hawareyou.murajaahku",
  appName: "MurajaahKu",
  webDir: "dist",
  backgroundColor: "#3b4f80",
  // White clock and battery icons: the app is dark blue in day and night mode.
  plugins: { SystemBars: { style: "DARK" } },
};

export default config;
