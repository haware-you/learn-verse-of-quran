import react from "@astrojs/react";
import { defineConfig } from "astro/config";

export default defineConfig({
  integrations: [react()],
  // Pages become `privasi.html`, not `privasi/index.html`. Inside the phone app, Capacitor
  // answers any path without a file extension with the home page.
  build: { format: "file" },
  devToolbar: { enabled: false },
});
