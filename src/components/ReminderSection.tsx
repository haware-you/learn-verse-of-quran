import { useState } from "react";
import { isTime, openPhoneSettings } from "../lib/reminder.ts";
import type { ReminderControls } from "./useReminder.ts";

export function ReminderSection({ controls }: { controls: NonNullable<ReminderControls> }) {
  const { reminder, allowed, failed, set, ask } = controls;
  /** Says what the phone is about to ask, before it asks. */
  const [explaining, setExplaining] = useState(false);
  const active = reminder.on && allowed === "granted";
  return (
    <section className="stack">
      <button
        type="button"
        role="switch"
        className="tonal row between full switch"
        aria-checked={active}
        onClick={() => {
          if (active) set({ ...reminder, on: false });
          else if (allowed === "granted") set({ ...reminder, on: true });
          else setExplaining(true);
        }}
      >
        <span>
          <span className="strong">Pengingat murajaah</span>
          <span className="small soft" style={{ display: "block" }}>
            Sekali sehari, cuma kalau kamu belum main.
          </span>
        </span>
        <span className="knob" aria-hidden="true" />
      </button>
      {explaining && allowed !== "granted" ? (
        <div className="tonal stack" role="group" aria-label="Izin notifikasi">
          <p>Habis ini HP kamu nanya soal notifikasi. Pilih Izinkan, biar pengingatnya bisa muncul.</p>
          <div className="grid two">
            <button type="button" className="quiet" onClick={() => setExplaining(false)}>
              Nanti aja
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setExplaining(false);
                // Kept on even when refused: allowing it later in the phone's settings is then enough.
                void ask().then(() => set({ ...reminder, on: true }));
              }}
            >
              Lanjut
            </button>
          </div>
        </div>
      ) : null}
      {active ? (
        <div>
          <label htmlFor="reminder-time" className="strong">
            Jam berapa?
          </label>
          <input
            id="reminder-time"
            className="field"
            type="time"
            value={reminder.time}
            // Clearing the clock gives an empty time. The last good one stays.
            onChange={(e) => isTime(e.target.value) && set({ ...reminder, time: e.target.value })}
          />
          <p className="small soft">Bisa telat sampai sekitar sejam, tergantung HP kamu.</p>
        </div>
      ) : null}
      {reminder.on && !active && !explaining ? (
        <div className="tonal stack" role="alert">
          <p>Notifikasinya belum diizinin, jadi pengingatnya belum bisa muncul. Nyalain dulu di pengaturan HP.</p>
          <div className="grid two">
            <button type="button" className="quiet" onClick={() => set({ ...reminder, on: false })}>
              Nggak jadi
            </button>
            <button type="button" className="quiet" onClick={() => void openPhoneSettings().catch(() => {})}>
              Buka pengaturan
            </button>
          </div>
        </div>
      ) : null}
      {active && failed ? (
        <div className="alert flat" role="alert">
          <p>Pengingatnya belum kepasang. Coba matiin, terus nyalain lagi.</p>
        </div>
      ) : null}
    </section>
  );
}
