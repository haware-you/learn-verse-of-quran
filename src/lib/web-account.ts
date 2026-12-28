import { initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  deleteUser,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithPopup,
  signOut as leave,
  type User,
} from "firebase/auth";
import type { Player } from "./backup.ts";
import { CloudError } from "./cloud.ts";

/**
 * Google sign-in for the website. Loaded only for someone who has answered the age question as
 * an adult, so nobody else's browser contacts Google. These values identify the project and are
 * public by design: firestore.rules decide who may read what.
 *
 * A new web address has to be added in the Firebase console first:
 * Authentication > Settings > Authorized domains.
 */
const auth = initializeAuth(
  initializeApp({
    apiKey: "AIzaSyD_XBimjQ-DWUwFhYMDpPNjUHVuKNF3W8Q",
    authDomain: "murajaahku-14dad.firebaseapp.com",
    projectId: "murajaahku-14dad",
  }),
  { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver },
);
const player = (u: User | null): Player | null => (u ? { uid: u.uid, email: u.email ?? "" } : null);

/** Firebase's network error, in the words the backup already understands. */
async function online<T>(job: Promise<T>): Promise<T> {
  try {
    return await job;
  } catch (e) {
    if ((e as { code?: string }).code === "auth/network-request-failed") throw new CloudError("offline", "auth");
    throw e;
  }
}

/** On phones and in Safari this also prepares the Google window, which must open right after a tap. */
export async function current(): Promise<Player | null> {
  await auth.authStateReady();
  return player(auth.currentUser);
}

const CLOSED = ["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"];
export async function signIn(): Promise<Player | null> {
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: "select_account" });
  try {
    return player((await online(signInWithPopup(auth, google))).user);
  } catch (e) {
    if (CLOSED.includes((e as { code?: string }).code ?? "")) return null;
    throw e;
  }
}
export const signOut = () => leave(auth);
export async function remove(): Promise<void> {
  if (auth.currentUser) await online(deleteUser(auth.currentUser));
}
export async function token(): Promise<string> {
  if (!auth.currentUser) throw new CloudError("denied", "signed out");
  return online(auth.currentUser.getIdToken());
}
