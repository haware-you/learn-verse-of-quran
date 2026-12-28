/**
 * The backup document, over Firestore's REST API: three plain requests instead of a large
 * SDK. Every write names the revision it replaces, so the server refuses a write from a
 * phone that has not seen the newest backup. Access is decided by firestore.rules.
 */
const PROJECT = "murajaahku-14dad";
const LIVE = "https://firestore.googleapis.com/v1";
const TIMEOUT_MS = 15_000;

export type CloudBackup = { state: string; revision: string };
/** "changed": another phone saved in the meantime. "offline" also covers a server that does not answer. */
export type CloudProblem = "offline" | "changed" | "denied";
export class CloudError extends Error {
  problem: CloudProblem;
  constructor(problem: CloudProblem, detail = "") {
    super(`${problem} ${detail}`.trim());
    this.problem = problem;
  }
}

export function cloud(token: () => Promise<string>, base = LIVE) {
  const documents = `projects/${PROJECT}/databases/(default)/documents`;
  const url = (uid: string) => `${base}/${documents}/backups/${encodeURIComponent(uid)}`;

  async function send(method: string, target: string, body?: unknown): Promise<any> {
    const auth = await token();
    let res: Response;
    try {
      res = await fetch(target, {
        method,
        headers: { Authorization: `Bearer ${auth}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      throw new CloudError("offline", String(e));
    }
    if (res.ok) return res.json().catch(() => ({}));
    if (res.status === 404 && method === "GET") return null;
    const status = (await res.json().catch(() => null))?.error?.status;
    if (["FAILED_PRECONDITION", "ALREADY_EXISTS", "NOT_FOUND", "ABORTED"].includes(status)) throw new CloudError("changed", status);
    if (res.status === 401 || res.status === 403) throw new CloudError("denied", status);
    throw new CloudError("offline", `${res.status} ${status}`);
  }

  return {
    async read(uid: string): Promise<CloudBackup | null> {
      const doc = await send("GET", url(uid));
      return doc ? { state: doc.fields?.state?.stringValue ?? "", revision: doc.updateTime } : null;
    },
    /** `replaces` is the revision this phone last saw, or null when it saw none. */
    async write(uid: string, state: string, replaces: string | null): Promise<string> {
      // A commit, because the emulator ignores a revision given in the address of a PATCH.
      const done = await send("POST", `${base}/${documents}:commit`, {
        writes: [
          {
            update: { name: `${documents}/backups/${uid}`, fields: { state: { stringValue: state } } },
            currentDocument: replaces ? { updateTime: replaces } : { exists: false },
          },
        ],
      });
      return done.writeResults[0].updateTime;
    },
    async remove(uid: string): Promise<void> {
      await send("DELETE", url(uid));
    },
  };
}
export type Cloud = ReturnType<typeof cloud>;
