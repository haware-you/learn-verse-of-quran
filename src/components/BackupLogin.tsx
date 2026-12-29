import { useEffect, useRef, useState } from "react";
import { BackupProblem, GoogleButton } from "./Backup.tsx";
import { inOtherApp } from "../lib/account.ts";
import type { BackupControls } from "./useBackup.ts";

/** The Google button, with the age question in front of it. Used in Atur and in onboarding. */
export function BackupLogin({ backup, invite }: { backup: BackupControls; invite?: string }) {
  const [asking, setAsking] = useState(false);
  const [helping, setHelping] = useState(false);
  if (backup.closed && helping)
    return (
      <ParentForm
        onCancel={() => setHelping(false)}
        onDone={async () => {
          setAsking(true);
          await backup.parentHelps();
          void (backup.needsOwnTap ? backup.prepare() : backup.connect());
        }}
      />
    );
  if (backup.closed)
    return (
      <div className="stack">
        <p className="small soft" role="status">
          Buat simpan cadangan, pakai akun orang tua, ya. Tenang, mainnya tetap bisa semua.
        </p>
        <button type="button" className="quiet full" onClick={() => setHelping(true)}>
          Ayah atau Bunda mau bantu
        </button>
      </div>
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
          Oke! Sekarang pilih akun Googlenya.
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

/**
 * For a parent beside the child. The sum only keeps a small child from wandering through: it
 * does not prove who is answering, so the text asks for the parent's own account.
 */
function ParentForm({ onCancel, onDone }: { onCancel: () => void; onDone: () => Promise<void> }) {
  const [[a, b], setSum] = useState(newSum);
  const [answer, setAnswer] = useState("");
  const [wrong, setWrong] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  return (
    <form
      className="tonal stack parent"
      onSubmit={(e) => {
        e.preventDefault();
        if (Number(answer) === a * b) return void onDone();
        setWrong(true);
        setAnswer("");
        setSum(newSum());
        field.current?.focus();
      }}
    >
      <div>
        <h3>Buat Ayah atau Bunda</h3>
        <p className="small soft" id="parent-about">
          Pakai akun Google Ayah atau Bunda sendiri, bukan akun anak. Yang disimpan progres main, pengaturan, dan nama
          panggilannya. Bisa dihapus kapan aja lewat Atur.
        </p>
      </div>
      <div>
        <label htmlFor="sum" className="strong">
          Berapa {a} × {b}?
        </label>
        <input
          ref={field}
          id="sum"
          className="field"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="next"
          aria-describedby="parent-about"
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value.replace(/\D/g, "").slice(0, 4));
            setWrong(false);
          }}
        />
      </div>
      {wrong ? (
        <p className="alert flat" role="alert">
          Belum pas. Coba hitungan yang baru.
        </p>
      ) : null}
      <div className="grid two">
        <button type="button" className="quiet" onClick={onCancel}>
          Batal
        </button>
        <button type="submit" className="btn" disabled={!answer}>
          Lanjut
        </button>
      </div>
    </form>
  );
}
const newSum = (): [number, number] => [12 + Math.floor(Math.random() * 8), 6 + Math.floor(Math.random() * 4)];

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
