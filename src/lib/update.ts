import { Capacitor, registerPlugin } from "@capacitor/core";
import { version } from "../../package.json";

/**
 * Updates for the Android app downloaded from the website. The Google Play edition has no
 * AppUpdate plugin, and a browser always gets the newest version by itself.
 */
export const VERSION = version;

const LATEST = "https://api.github.com/repos/haware-you/learn-verse-of-quran/releases/latest";

const AppUpdate = registerPlugin<{
  allowed(): Promise<{ allowed: boolean }>;
  openSettings(): Promise<void>;
  install(options: { version: string }): Promise<void>;
  addListener(event: "progress", on: (e: { percent: number }) => void): Promise<{ remove(): Promise<void> }>;
}>("AppUpdate");

export const canUpdate = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("AppUpdate");

const parts = (v: string) => /^v?(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(v)?.slice(1).map(Number) ?? null;

/** The version to offer, without the "v", or null when this one is as new or the answer makes no sense. */
export function newer(latest: unknown, mine: string): string | null {
  const a = typeof latest === "string" ? parts(latest) : null;
  const b = parts(mine);
  if (!a || !b) return null;
  const at = a.findIndex((n, i) => n !== b[i]);
  return at >= 0 && a[at] > b[at] ? a.join(".") : null;
}

/** Throws when GitHub cannot be reached. */
export async function findUpdate(): Promise<string | null> {
  const answer = await fetch(LATEST, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
  return newer((await answer.json()).tag_name, VERSION);
}

export const mayInstall = async () => (await AppUpdate.allowed()).allowed;
export const openInstallSettings = () => AppUpdate.openSettings();

/** Ends when Android's installer opens. Installing closes this app. */
export async function installUpdate(version: string, onPercent: (percent: number) => void) {
  const listener = await AppUpdate.addListener("progress", (e) => onPercent(e.percent));
  try {
    await AppUpdate.install({ version });
  } finally {
    await listener.remove();
  }
}
