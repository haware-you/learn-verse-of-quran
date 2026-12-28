import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import config from "../capacitor.config.ts";
import { backups, type Link } from "../src/lib/backup.ts";
import { cloud, CloudError, type Cloud, type CloudBackup } from "../src/lib/cloud.ts";
import { emptyState, type GameState } from "../src/lib/game.ts";

/** Same promises as the server: a write must name the revision it replaces. */
function memoryCloud() {
  let doc: CloudBackup | null = null;
  let n = 0;
  const api: Cloud = {
    read: async () => doc,
    async write(_uid, state, replaces) {
      if ((doc?.revision ?? null) !== replaces) throw new CloudError("changed");
      doc = { state, revision: `r${++n}` };
      return doc.revision;
    },
    async remove() {
      doc = null;
    },
  };
  return api;
}
function phone(api: Cloud) {
  let link: Link | null = null;
  return backups(api, { get: async () => link, set: async (l) => void (link = l) }, () => 1);
}
const played = (rounds: number): GameState => ({ ...emptyState(), onboarded: true, rounds, points: rounds * 50, name: "Haq" });

/** With the Firestore emulator running, the same rules are checked against the real server code. */
const EMULATOR = process.env.FIRESTORE_EMULATOR;
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const tokenFor = (uid: string) => {
  const t = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: uid, user_id: uid, aud: "murajaahku-14dad", iss: "https://securetoken.google.com/murajaahku-14dad", iat: t, exp: t + 3600 })}.`;
};
const real = (uid: string) => cloud(async () => tokenFor(uid), `${EMULATOR}/v1`);

describe.each([["memory", memoryCloud], ...(EMULATOR ? [["emulator", () => real(uid)] as const] : [])] as const)("backup on %s", (_n, make) => {
  let api: Cloud;
  beforeEach(() => {
    uid = `u${Math.random().toString(36).slice(2)}`;
    api = make();
  });
  it("saves, and restores on a new phone", async () => {
    expect((await phone(api).sync(uid, played(4))).kind).toBe("saved");
    const o = await phone(api).sync(uid, emptyState());
    expect(o).toMatchObject({ kind: "restore", state: { rounds: 4, points: 200, name: "Haq" } });
  });
  it("keeps saving from the same phone", async () => {
    const a = phone(api);
    for (const n of [1, 2, 2, 3]) expect((await a.sync(uid, played(n))).kind).toBe("saved");
    expect(JSON.parse((await api.read(uid))!.state).rounds).toBe(3);
  });
  it("never replaces unseen progress without asking", async () => {
    const a = phone(api);
    const b = phone(api);
    await a.sync(uid, played(4));
    await b.sync(uid, emptyState());
    await b.sync(uid, played(6));
    const o = await a.sync(uid, played(5));
    expect(o).toMatchObject({ kind: "choose", theirs: { rounds: 6 } });
    expect(JSON.parse((await api.read(uid))!.state).rounds).toBe(6);
    if (o.kind !== "choose") return;
    await a.keepPhone(uid, played(5), o.revision);
    expect(JSON.parse((await api.read(uid))!.state).rounds).toBe(5);
    expect((await a.sync(uid, played(7))).kind).toBe("saved");
    // A choice made on old information is refused.
    await expect(b.keepPhone(uid, played(1), o.revision)).rejects.toMatchObject({ problem: "changed" });
  });
  it("picks up what another device played, only with nothing unsaved here", async () => {
    const a = phone(api);
    const b = phone(api);
    await a.sync(uid, played(4));
    await b.sync(uid, emptyState());
    expect((await a.sync(uid, played(4), () => true)).kind).toBe("saved");
    await b.sync(uid, played(6));
    // An answer given while waiting is never replaced, and the newer backup still gets noticed.
    expect((await a.sync(uid, played(4), () => false)).kind).toBe("saved");
    expect((await a.sync(uid, played(5), () => true)).kind).toBe("choose");
    expect(await a.sync(uid, played(4), () => true)).toMatchObject({ kind: "restore", state: { rounds: 6 } });
    // From then on it saves on top of the other device's progress.
    expect((await a.sync(uid, played(7))).kind).toBe("saved");
  });
  it("does not bring back a backup deleted on another device", async () => {
    const a = phone(api);
    await a.sync(uid, played(4));
    await phone(api).erase(uid);
    expect((await a.sync(uid, played(4), () => true)).kind).toBe("saved");
    expect(await api.read(uid)).toBeNull();
  });
  it("treats a save whose answer got lost as saved", async () => {
    await phone(api).sync(uid, played(4));
    expect((await phone(api).sync(uid, played(4))).kind).toBe("saved");
  });
  it("leaves a backup from a newer app alone", async () => {
    await api.write(uid, '{"v":99}', null);
    expect((await phone(api).sync(uid, played(1))).kind).toBe("newer");
    expect((await api.read(uid))!.state).toBe('{"v":99}');
  });
  it("erases", async () => {
    const a = phone(api);
    await a.sync(uid, played(1));
    await a.erase(uid);
    expect(await api.read(uid)).toBeNull();
  });
});
let uid = "";

describe.runIf(EMULATOR)("firestore.rules", () => {
  const denied = { problem: "denied" };
  it("lets nobody else in", async () => {
    const mine = `m${Date.now()}`;
    await real(mine).write(mine, "{}", null);
    const other = real("intruder");
    await expect(other.read(mine)).rejects.toMatchObject(denied);
    await expect(other.write(mine, "{}", (await real(mine).read(mine))!.revision)).rejects.toMatchObject(denied);
    await expect(other.remove(mine)).rejects.toMatchObject(denied);
    await expect(other.write("someone-new", "{}", null)).rejects.toMatchObject(denied);
    const base = `${EMULATOR}/v1/projects/murajaahku-14dad/databases/(default)/documents`;
    for (const path of ["backups", `backups/${mine}`, "other/x"]) expect((await fetch(`${base}/${path}`)).status).toBe(403);
    const auth = { headers: { Authorization: `Bearer ${tokenFor(mine)}` } };
    for (const path of ["backups", "other/x"]) expect((await fetch(`${base}/${path}`, auth)).status).toBe(403);
    // Extra fields are refused too.
    const extra = await fetch(`${base}/backups/${mine}`, { method: "PATCH", ...auth, body: JSON.stringify({ fields: { state: { stringValue: "{}" }, x: { stringValue: "y" } } }) });
    expect(extra.status).toBe(403);
  });
  it("limits the size, with room for every question", async () => {
    const id = `s${Date.now()}`;
    await expect(real(id).write(id, "x".repeat(900_000), null)).rejects.toMatchObject(denied);
    await expect(real(id).write(id, "x".repeat(850_000), null)).resolves.toBeTruthy();
  });
});

describe("Android sign-in setup", () => {
  it("loads Google in the plugin and in the build", () => {
    expect(config.plugins?.FirebaseAuthentication?.providers).toContain("google.com");
    expect(readFileSync("android/variables.gradle", "utf8")).toMatch(/rgcfaIncludeGoogle = true/);
    const google = JSON.parse(readFileSync("android/app/google-services.json", "utf8"));
    expect(google.client[0].client_info.android_client_info.package_name).toBe(config.appId);
  });
});
