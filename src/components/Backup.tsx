import { useEffect, useRef, useState } from "react";
import type { GameState } from "../lib/game.ts";
import { BackupLogin } from "./BackupLogin.tsx";
import { Bone } from "./Skeleton.tsx";
import type { BackupControls } from "./useBackup.ts";

/** Google's own mark, in its own colours: their sign-in guidelines do not allow restyling it. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function GoogleButton({ busy, onClick, children }: { busy: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" className="google" disabled={busy} onClick={onClick}>
      <GoogleMark />
      {busy ? "Sebentar…" : children}
    </button>
  );
}

const PROBLEMS = {
  offline: "Belum bisa nyambung. Cek internet kamu, nanti dicoba lagi otomatis.",
  failed: "Belum berhasil. Coba lagi sebentar lagi, ya.",
  "other-account": "Akunnya beda, jadi nggak ada yang dihapus. Masuk lagi pakai akun yang tadi.",
  blocked: "Browsermu nahan jendela Google. Izinin pop-up buat situs ini, terus coba lagi.",
  "half-deleted": "Cadangannya udah dihapus, tapi akunnya belum. Masuk lagi, terus hapus sekali lagi.",
};
export function BackupProblem({ backup }: { backup: BackupControls }) {
  const box = useRef<HTMLDivElement>(null);
  // It can appear behind the tab bar, where it would look as if the button did nothing.
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, and React would call it as a cleanup.
    box.current?.scrollIntoView({ block: "center" });
  }, [backup.problem]);
  return backup.problem ? (
    <div ref={box} className="alert flat" role="alert">
      <p>{PROBLEMS[backup.problem]}</p>
      {backup.problem === "failed" && backup.detail ? <p className="small">Kode: {backup.detail}</p> : null}
    </div>
  ) : null;
}

const when = (t: number) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(t);

export function BackupSection({ backup }: { backup: BackupControls }) {
  const [asking, setAsking] = useState(false);
  if (!backup.available) return null;
  // Asking Google who is signed in can take a moment on the web.
  if (backup.status === "loading")
    return (
      <section className="stack" aria-busy="true">
        <h2>Cadangan</h2>
        <Bone w="80%" h="1.125rem" />
        <Bone w="100%" h="52px" r="16px" />
      </section>
    );
  return (
    <section className="stack" aria-labelledby="backup-title">
      <div>
        <h2 id="backup-title">Cadangan</h2>
        <p className="soft small">
          {backup.status === "off"
            ? "Simpan progres ke akun Google, biar bisa lanjut di HP atau laptop lain. Nggak wajib."
            : "Kesimpan otomatis tiap selesai sesi."}
        </p>
      </div>
      {backup.status === "off" ? null : <BackupProblem backup={backup} />}
      {backup.status === "off" ? (
        <BackupLogin backup={backup} />
      ) : (
        <div className="tonal stack">
          <div>
            <p className="strong" style={{ overflowWrap: "anywhere" }}>
              {backup.player?.email || "Akun Google"}
            </p>
            <p className="small soft" role="status">
              {backup.status === "newer"
                ? "Cadanganmu dari versi aplikasi yang lebih baru. Update dulu aplikasinya."
                : backup.status === "choose"
                  ? "Nunggu kamu pilih progres di atas."
                  : backup.busy
                    ? "Lagi nyimpan…"
                    : backup.savedAt
                      ? `Terakhir kesimpan ${when(backup.savedAt)}`
                      : "Belum kesimpan"}
            </p>
          </div>
          {asking ? (
            <div className="stack" role="group" aria-label="Hapus cadangan dan akun">
              <p>Hapus cadangan dan akunmu dari server? Progres di perangkat ini tetap ada.</p>
              <div className="grid two">
                <button type="button" className="quiet" onClick={() => setAsking(false)}>
                  Batal
                </button>
                <button
                  type="button"
                  className="quiet danger"
                  disabled={backup.busy}
                  onClick={() => void backup.erase().then(() => setAsking(false))}
                >
                  Ya, hapus
                </button>
              </div>
            </div>
          ) : (
            <div className="grid two">
              <button type="button" className="quiet" disabled={backup.busy} onClick={() => void backup.disconnect()}>
                Keluar
              </button>
              <button type="button" className="quiet" disabled={backup.busy} onClick={() => setAsking(true)}>
                Hapus akun
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Two different histories. The player decides, because merging would invent a third. */
export function BackupChoice({ backup, state }: { backup: BackupControls; state: GameState }) {
  if (backup.status !== "choose" || !backup.theirs) return null;
  const sum = (s: GameState) => `${s.rounds} sesi, ${s.points} poin`;
  return (
    <section className="felt stack choice" aria-labelledby="choice-title">
      <div>
        <h2 id="choice-title">Progresmu ada dua</h2>
        <p className="small">Yang di cadangan beda sama yang di sini. Mau lanjut pakai yang mana? Yang satunya bakal diganti.</p>
      </div>
      <button type="button" className="option" disabled={backup.busy} onClick={() => void backup.choose("backup")}>
        <span>
          <span className="strong">Pakai cadangan</span>
          <span className="small muted" style={{ display: "block" }}>
            {sum(backup.theirs)}
          </span>
        </span>
      </button>
      <button type="button" className="option" disabled={backup.busy} onClick={() => void backup.choose("phone")}>
        <span>
          <span className="strong">Pakai yang di sini</span>
          <span className="small muted" style={{ display: "block" }}>
            {sum(state)}
          </span>
        </span>
      </button>
      <BackupProblem backup={backup} />
    </section>
  );
}
