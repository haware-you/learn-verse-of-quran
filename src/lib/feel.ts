import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

/** Small vibrations. Each one marks something that happened, so there are only four. */
let on = true;
export const setHaptics = (value: boolean) => {
  on = value;
};

// A phone without a motor, or with vibration off, must never break the game.
const run = (f: () => Promise<void>) => {
  if (on && Capacitor.isNativePlatform()) f().catch(() => {});
};

export const feel = {
  tap: () => run(() => Haptics.impact({ style: ImpactStyle.Light })),
  right: () => run(() => Haptics.impact({ style: ImpactStyle.Medium })),
  wrong: () => run(() => Haptics.notification({ type: NotificationType.Warning })),
  win: () => run(() => Haptics.notification({ type: NotificationType.Success })),
};
