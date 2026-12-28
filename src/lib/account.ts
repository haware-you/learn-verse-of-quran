import { FirebaseAuthentication as Auth, type User } from "@capacitor-firebase/authentication";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import type { AgeMemory } from "./age.ts";
import { backups, type Accounts, type Link, type Player } from "./backup.ts";
import { cloud } from "./cloud.ts";

/** Google sign-in runs in Android's own account picker, so the web version has no backup. */
export const canBackUp = Capacitor.getPlatform() === "android";

const player = (u: User | null): Player | null => (u ? { uid: u.uid, email: u.email ?? "" } : null);

export const accounts: Accounts = {
  current: async () => player((await Auth.getCurrentUser()).user),
  async signIn() {
    try {
      return player((await Auth.signInWithGoogle()).user);
    } catch (e) {
      // Only this code. Setup mistakes are also reported as "cancelled", and must not pass silently.
      if ((e as { code?: string }).code === "SIGN_IN_CANCELED") return null;
      throw e;
    }
  },
  signOut: () => Auth.signOut(),
  remove: () => Auth.deleteUser(),
};

const AGE_KEY = "main-ayat/age";
export const ageStore = {
  async get(): Promise<AgeMemory> {
    const { value } = await Preferences.get({ key: AGE_KEY });
    return value ? (JSON.parse(value) as AgeMemory) : null;
  },
  set: (m: AgeMemory) => (m ? Preferences.set({ key: AGE_KEY, value: JSON.stringify(m) }) : Preferences.remove({ key: AGE_KEY })),
};

const KEY = "main-ayat/backup";
export const backup = backups(
  cloud(async () => (await Auth.getIdToken()).token),
  {
    async get() {
      const { value } = await Preferences.get({ key: KEY });
      return value ? (JSON.parse(value) as Link) : null;
    },
    set: (link) => (link ? Preferences.set({ key: KEY, value: JSON.stringify(link) }) : Preferences.remove({ key: KEY })),
  },
);
