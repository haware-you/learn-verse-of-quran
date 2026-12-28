import { useEffect, useRef, useState } from "react";
import { BackupProblem, GoogleButton } from "./Backup.tsx";
import type { BackupControls } from "./useBackup.ts";

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** The Google button, with the age question in front of it. Used in Atur and in onboarding. */
export function BackupLogin({ backup, invite }: { backup: BackupControls; invite?: string }) {
  const [asking, setAsking] = useState(false);
  if (backup.closed)
    return (
      <p className="small soft" role="status">
        Cadangan belum bisa dipakai di HP ini. Tenang, mainnya tetap bisa semua.
      </p>
    );
  if (asking && !backup.adult) return <AgeForm backup={backup} onCancel={() => setAsking(false)} />;
  return (
    <>
      {invite ? <p className="small soft">{invite}</p> : null}
      <GoogleButton
        busy={backup.busy}
        onClick={() => {
          if (!backup.adult) setAsking(true);
          else void (backup.status === "on" ? backup.save() : backup.connect());
        }}
      >
        Masuk dengan Google
      </GoogleButton>
      <BackupProblem backup={backup} />
    </>
  );
}

function AgeForm({ backup, onCancel }: { backup: BackupControls; onCancel: () => void }) {
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [invalid, setInvalid] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);
  const digits = (set: (v: string) => void, max: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
    set(e.target.value.replace(/\D/g, "").slice(0, max));
    setInvalid(false);
  };
  return (
    <form
      className="tonal stack"
      aria-labelledby="birth-title"
      onSubmit={async (e) => {
        e.preventDefault();
        const answer = await backup.answerAge({ day: Number(day), month: Number(month), year: Number(year) });
        if (answer === "invalid") setInvalid(true);
        else if (answer === "adult") void backup.connect();
      }}
    >
      <div>
        <h3 id="birth-title">Kapan kamu lahir?</h3>
        <p className="small soft">Diisi dulu sebelum masuk akun. Tanggalnya nggak disimpan.</p>
      </div>
      <div className="birth">
        <label>
          <span className="small">Tanggal</span>
          <input ref={first} className="field" inputMode="numeric" autoComplete="off" value={day} onChange={digits(setDay, 2)} />
        </label>
        <label>
          <span className="small">Bulan</span>
          <select
            className="field"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setInvalid(false);
            }}
          >
            <option value="" disabled>
              Pilih
            </option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="small">Tahun</span>
          <input className="field" inputMode="numeric" autoComplete="off" value={year} onChange={digits(setYear, 4)} />
        </label>
      </div>
      {invalid ? (
        <p className="alert flat" role="alert">
          Tanggalnya belum pas. Coba cek lagi.
        </p>
      ) : null}
      <div className="grid two">
        <button type="button" className="quiet" onClick={onCancel}>
          Batal
        </button>
        <button type="submit" className="btn" disabled={!day || !month || year.length < 4}>
          Lanjut
        </button>
      </div>
    </form>
  );
}
