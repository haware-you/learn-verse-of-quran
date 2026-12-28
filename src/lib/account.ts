import { FirebaseAuthentication as Auth, type User } from "@capacitor-firebase/authentication";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { isAdult, type AgeMemory } from "./age.ts";
import { backups, type Accounts, type Link, type Player } from "./backup.ts";
import { cloud } from "./cloud.ts";

const AGE_KEY = "main-ayat/age";
export const ageStore = {
  async get(): Promise<AgeMemory> {
    const { value } = await Preferences.get({ key: AGE_KEY });
    return value ? (JSON.parse(value) as AgeMemory) : null;
  },
  set: (m: AgeMemory) => (m ? Preferences.set({ key: AGE_KEY, value: JSON.stringify(m) }) : Preferences.remove({ key: AGE_KEY })),
};

const onWeb = Capacitor.getPlatform() === "web";
/** The Android app and the website. iPhone needs Apple sign-in first. */
export const canBackUp = onWeb || Capacitor.getPlatform() === "android";

/** Google refuses to sign anyone in inside another app's built-in browser. */
export const inOtherApp =
  onWeb && typeof navigator !== "undefined" && /Instagram|FBAN|FBAV|Line\/|musical_ly|BytedanceWebview|; wv\)/.test(navigator.userAgent);

const player = (u: User | null): Player | null => (u ? { uid: u.uid, email: u.email ?? "" } : null);

const phoneAccounts: Accounts = {
  prepare: async () => {},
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

const web = () => import("./web-account.ts");
const webAccounts: Accounts = {
  prepare: async () => void (await (await web()).current()),
  // Without an adult's answer nobody can be signed in, so Google's code is not even loaded.
  current: async () => (isAdult(await ageStore.get()) ? (await web()).current() : null),
  signIn: async () => (await web()).signIn(),
  signOut: async () => (await web()).signOut(),
  remove: async () => (await web()).remove(),
};
export const accounts = onWeb ? webAccounts : phoneAccounts;
/** Browsers block a window that opens long after the tap, so the web asks for one more tap. */
export const needsOwnTap = onWeb;

const KEY = "main-ayat/backup";
export const backup = backups(
  cloud(async () => (onWeb ? (await web()).token() : (await Auth.getIdToken()).token)),
  {
    async get() {
      const { value } = await Preferences.get({ key: KEY });
      return value ? (JSON.parse(value) as Link) : null;
    },
    set: (link) => (link ? Preferences.set({ key: KEY, value: JSON.stringify(link) }) : Preferences.remove({ key: KEY })),
  },
);
