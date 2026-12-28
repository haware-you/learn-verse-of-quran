import { useEffect, useRef, useState } from "react";
import { BackupProblem, GoogleButton } from "./Backup.tsx";
import { inOtherApp } from "../lib/account.ts";
import type { BackupControls } from "./useBackup.ts";

/** The Google button, with the age question in front of it. Used in Atur and in onboarding. */
export function BackupLogin({ backup, invite }: { backup: BackupControls; invite?: string }) {
  const [asking, setAsking] = useState(false);
  if (backup.closed)
    return (
      <p className="small soft" role="status">
        Cadangan belum bisa dipakai di perangkat ini. Tenang, mainnya tetap bisa semua.
      </p>
    );
  if (inOtherApp)
    return (
      <p className="small soft">
        Mau simpan progres ke akun Google? Buka murajaahku.vercel.app di Chrome atau Safari dulu, ya. Dari aplikasi ini Google
        nggak bisa dibuka.
      </p>
    );
  if (asking && !backup.adult) return <AgeForm backup={backup} onCancel={() => setAsking(false)} />;
  return (
    <>
      <BackupProblem backup={backup} />
      {asking && backup.needsOwnTap ? (
        <p className="small soft" role="status">
          Oke! Sekarang pilih akun Google kamu.
        </p>
      ) : invite ? (
        <p className="small soft">{invite}</p>
      ) : null}
      <GoogleButton
        busy={backup.busy}
        onClick={() => {
          if (!backup.adult) setAsking(true);
          else void (backup.status === "on" ? backup.save() : backup.connect());
        }}
      >
        Masuk dengan Google
      </GoogleButton>
    </>
  );
}

function AgeForm({ backup, onCancel }: { backup: BackupControls; onCancel: () => void }) {
  const [age, setAge] = useState("");
  const [invalid, setInvalid] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);
  return (
    <form
      className="tonal stack age"
      onSubmit={async (e) => {
        e.preventDefault();
        const answer = await backup.answerAge(Number(age));
        if (answer === "invalid") setInvalid(true);
        else if (answer === "adult") void (backup.needsOwnTap ? backup.prepare() : backup.connect());
      }}
    >
      <div>
        <h3>
          <label htmlFor="age">Berapa umurmu?</label>
        </h3>
        <p className="small soft" id="age-about">
          Diisi dulu sebelum masuk akun. Umurnya nggak disimpan.
        </p>
      </div>
      <input
        ref={field}
        id="age"
        className="field"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="next"
        aria-describedby="age-about"
        value={age}
        onChange={(e) => {
          setAge(e.target.value.replace(/\D/g, "").slice(0, 3));
          setInvalid(false);
        }}
      />
      {invalid ? (
        <p className="alert flat" role="alert">
          Umurnya belum pas. Coba cek lagi.
        </p>
      ) : null}
      <div className="grid two">
        <button type="button" className="quiet" onClick={onCancel}>
          Batal
        </button>
        <button type="submit" className="btn" disabled={!age}>
          Lanjut
        </button>
      </div>
    </form>
  );
}
