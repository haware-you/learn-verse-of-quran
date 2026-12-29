import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Preferences } from "@capacitor/preferences";

/**
 * One murajaah reminder a day, made by the phone itself: no server, no account.
 *
 * Every reminder is its own alarm, planned a fortnight ahead and planned again each time the
 * app is opened or a round ends. A repeating alarm could not skip a day already played. It
 * also means the reminders stop by themselves when the app has not been opened for a fortnight.
 */
export type Reminder = { on: boolean; /** "HH:MM", the phone's own time. */ time: string };
export type Permission = "granted" | "refused";

export const DAYS_AHEAD = 14;
export const NO_REMINDER: Reminder = { on: false, time: "18:30" };

// Not part of the game state: that one is backed up and shared with other devices.
const KEY = "main-ayat/reminder";
const CHANNEL = "murajaah";
const IDS = Array.from({ length: DAYS_AHEAD }, (_, i) => ({ id: i + 1 }));

export const isTime = (time: unknown): time is string => typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

/** The moments to remind at: never in the past, and never today once today has been played. */
export function plan(now: Date, time: string, playedToday: boolean): Date[] {
  const [h, m] = time.split(":").map(Number);
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h, m));
  return days.filter((at, i) => at > now && !(i === 0 && playedToday));
}

export const canRemind = () => Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("LocalNotifications");

export async function loadReminder(): Promise<Reminder> {
  try {
    const saved = JSON.parse((await Preferences.get({ key: KEY })).value ?? "null");
    return { on: saved?.on === true, time: isTime(saved?.time) ? saved.time : NO_REMINDER.time };
  } catch {
    return NO_REMINDER;
  }
}
export const saveReminder = (reminder: Reminder) => Preferences.set({ key: KEY, value: JSON.stringify(reminder) });

const read = (p: { display: string }): Permission => (p.display === "granted" ? "granted" : "refused");
export const permission = async () => read(await LocalNotifications.checkPermissions());
/** Android stops showing its question after two refusals. Then this answers "refused" at once. */
export const askPermission = async () => read(await LocalNotifications.requestPermissions());

const PhoneSettings = registerPlugin<{ openNotifications(): Promise<void> }>("PhoneSettings");
export const openPhoneSettings = () => PhoneSettings.openNotifications();

async function replan(reminder: Reminder, allowed: boolean, playedToday: () => boolean) {
  await LocalNotifications.cancel({ notifications: IDS });
  // The app is open, so a reminder still lying in the tray has done its job.
  await LocalNotifications.removeAllDeliveredNotifications();
  if (!reminder.on || !allowed) return;
  await LocalNotifications.createChannel({ id: CHANNEL, name: "Pengingat murajaah", importance: 3 });
  await LocalNotifications.schedule({
    notifications: plan(new Date(), reminder.time, playedToday()).map((at, i) => ({
      id: IDS[i].id,
      title: "Yuk murajaah sebentar",
      body: "Satu sesi aja.",
      channelId: CHANNEL,
      isExactNotification: false,
      schedule: { at, allowWhileIdle: true },
    })),
  });
}

/** One at a time, so an older plan can never be laid over a newer one. */
let queue: Promise<unknown> = Promise.resolve();
export function replanReminders(reminder: Reminder, allowed: boolean, playedToday: () => boolean): Promise<void> {
  const next = queue.then(() => replan(reminder, allowed, playedToday));
  queue = next.catch(() => {});
  return next;
}
