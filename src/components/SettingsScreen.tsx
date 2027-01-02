import { ChevronRight } from "lucide-react";
import { useState } from "react";
import type { GameState } from "../lib/game.ts";
import { canSupport } from "../lib/support.ts";
import { cleanName } from "../lib/storage.ts";
import { BackupSection } from "./Backup.tsx";
import type { BackupControls } from "./useBackup.ts";
import { NameField } from "./NameField.tsx";
import { ReminderSection } from "./ReminderSection.tsx";
import { GoalPicker, KnownPicker } from "./Setup.tsx";
import { VersionLine } from "./Update.tsx";
import type { UpdateControls } from "./useUpdate.ts";
import type { ReminderControls } from "./useReminder.ts";

export function SettingsScreen({
  state,
  backup,
  reminder,
  appUpdate,
  onChange,
}: {
  state: GameState;
  backup: BackupControls;
  reminder: ReminderControls;
  appUpdate: UpdateControls;
  onChange: (patch: Partial<Pick<GameState, "name" | "known" | "goal" | "haptics">>) => void;
}) {
  const [name, setName] = useState(state.name);
  return (
    <div className="stack gap-l settings cascade">
      <div>
        <h1>Atur</h1>
        <p className="soft">Begitu diganti, langsung kesimpan.</p>
      </div>
      <section className="stack">
        <h2>
          <label htmlFor="name">Nama panggilan</label>
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            (document.activeElement as HTMLElement | null)?.blur();
          }}
        >
          <NameField
            id="name"
            name={name}
            onName={(typed) => {
              setName(typed);
              onChange({ name: cleanName(typed) });
            }}
            onBlur={() => setName(cleanName(name))}
          />
        </form>
      </section>
      <section className="stack" aria-labelledby="goal-title">
        <h2 id="goal-title">Target harian</h2>
        <GoalPicker goal={state.goal} onGoal={(goal) => onChange({ goal })} />
      </section>
      {reminder ? <ReminderSection controls={reminder} /> : null}
      <section className="stack known" aria-labelledby="known-title">
        <div>
          <h2 id="known-title">Pilihan murajaah</h2>
          <p className="soft small">Soalnya cuma dari juz yang kamu pilih, mulai sesi berikutnya.</p>
        </div>
        <KnownPicker known={state.known} onKnown={(known) => onChange({ known })} />
      </section>
      <section className="vibration">
        <button
          type="button"
          role="switch"
          className="tonal row between full switch"
          aria-checked={state.haptics}
          onClick={() => onChange({ haptics: !state.haptics })}
        >
          <span>
            <span className="strong">Getar</span>
            <span className="small soft" style={{ display: "block" }}>
              HP bergetar dikit pas kamu jawab.
            </span>
          </span>
          <span className="knob" aria-hidden="true" />
        </button>
      </section>
      <BackupSection backup={backup} />
      {canSupport() ? (
        <a className="tonal row between full switch" href="/dukung.html" style={{ textDecoration: "none" }}>
          <span>
            <span className="strong">Dukung MurajaahKu</span>
            <span className="small soft" style={{ display: "block" }}>
              Buat orang dewasa. Nggak wajib.
            </span>
          </span>
          <ChevronRight size={22} aria-hidden="true" />
        </a>
      ) : null}
      <VersionLine update={appUpdate} />
      <footer className="grid two">
        <a className="quiet" href="/sumber.html">
          Sumber teks
        </a>
        <a className="quiet" href="/privasi.html">
          Privasi
        </a>
        <p className="small soft center credit">
          Dibuat oleh hawaree_yu dari Haq Studio
          <br />© 2026 Haq Studio
        </p>
      </footer>
    </div>
  );
}
