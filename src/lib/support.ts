import { Capacitor } from "@capacitor/core";
import { canUpdate } from "./update.ts";

/** The maker's own QRIS picture, such as "/dukung/qris.png". Empty hides that part of /dukung.html. */
export const QRIS: string = "";

/** The maker's portfolio, for parents who need a website. Empty hides that part of /dukung.html. */
export const PORTFOLIO: string = "https://frontend-hawaree.vercel.app/";

/** Nothing links to /dukung.html until there is a way to support. */
export const SUPPORT_OPEN = QRIS !== "" || PORTFOLIO !== "";

/** Not in the Google Play edition: Play does not let apps lead players to another way of paying. */
export const canSupport = () => SUPPORT_OPEN && (!Capacitor.isNativePlatform() || canUpdate());
