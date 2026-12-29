import { App as Phone } from "@capacitor/app";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameState } from "../lib/game.ts";
import {
  askPermission,
  canRemind,
  loadReminder,
  permission,
  replanReminders,
  saveReminder,
  type Permission,
  type Reminder,
} from "../lib/reminder.ts";
import { localDay } from "../lib/storage.ts";

/** Null in a browser and until loaded: then there is nothing to show. */
export type ReminderControls = {
  reminder: Reminder;
  allowed: Permission;
  /** The alarms could not be set. */
  failed: boolean;
  set: (reminder: Reminder) => void;
  ask: () => Promise<Permission>;
} | null;

export function useReminder(state: GameState | null): ReminderControls {
  const [reminder, setReminder] = useState<Reminder | null>(null);
  const [allowed, setAllowed] = useState<Permission>("refused");
  const [failed, setFailed] = useState(false);
  /** Counts returns to the app. The date, or the permission, may have changed meanwhile. */
  const [visit, setVisit] = useState(0);

  const latest = useRef(state);
  latest.current = state;
  const playedToday = useCallback(() => (latest.current?.days[localDay()] ?? 0) > 0, []);

  useEffect(() => {
    if (!canRemind()) return;
    Promise.all([loadReminder(), permission()]).then(
      ([saved, answer]) => {
        setAllowed(answer);
        setReminder(saved);
      },
      () => {},
    );
    const handle = Phone.addListener("appStateChange", ({ isActive }) => {
      if (!isActive) return;
      permission().then((answer) => {
        setAllowed(answer);
        setVisit((n) => n + 1);
      }, () => {});
    });
    return () => void handle.then((h) => h.remove());
  }, []);

  const ready = state !== null;
  const played = playedToday();
  useEffect(() => {
    if (!ready || !reminder) return;
    replanReminders(reminder, allowed === "granted", playedToday).then(
      () => setFailed(false),
      () => setFailed(true),
    );
  }, [ready, reminder, allowed, played, visit, playedToday]);

  if (!reminder) return null;
  return {
    reminder,
    allowed,
    failed,
    set: (next) => {
      setReminder(next);
      saveReminder(next).catch(() => setFailed(true));
    },
    ask: async () => {
      const answer = await askPermission().catch((): Permission => "refused");
      setAllowed(answer);
      return answer;
    },
  };
}
