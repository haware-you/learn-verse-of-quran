import { Capacitor } from "@capacitor/core";
import { canUpdate } from "./update.ts";

/** The maker's Saweria page. While this is empty, nothing links to /dukung.html and its amounts are off. */
export const SAWERIA: string = "";

/** Not in the Google Play edition: Play does not let apps lead players to another way of paying. */
export const canSupport = () => SAWERIA !== "" && (!Capacitor.isNativePlatform() || canUpdate());
