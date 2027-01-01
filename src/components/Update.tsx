import { openInstallSettings, VERSION } from "../lib/update.ts";
import type { UpdateControls } from "./useUpdate.ts";

/** Shown on Main and in Atur, and only when there is something newer. */
export function UpdateCard({ update }: { update: UpdateControls }) {
  if (!update?.version) return null;
  const { version, step, percent, install } = update;
  return (
    <section className={`tonal update ${step === "permission" || step === "loading" ? "stack" : "row between"}`} aria-label="Versi baru">
      <div>
        <h2>Ada versi baru</h2>
        <p className="small soft">
          {step === "permission"
            ? "HP kamu perlu izin dulu. Nyalain izin buat MurajaahKu, balik ke sini, terus ketuk Perbarui lagi."
            : step === "failed"
              ? "Belum berhasil. Cek internetnya, terus coba lagi."
              : step === "loading"
                ? "Lagi diunduh. Habis ini Android nanya dulu sebelum masang."
                : `Versi ${version}, progresmu aman.`}
        </p>
      </div>
      {step === "loading" ? (
        <progress max={100} value={percent} aria-label="Unduhan">
          {percent}%
        </progress>
      ) : (
        <div className="row">
          <button type="button" className="quiet" onClick={install}>
            {step === "failed" ? "Coba lagi" : "Perbarui"}
          </button>
          {step === "permission" ? (
            <button type="button" className="quiet" onClick={() => void openInstallSettings().catch(() => {})}>
              Buka pengaturan
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}

/** The version, at the end of Atur, with a way to look for a newer one. */
export function VersionLine({ update }: { update: UpdateControls }) {
  const said = update?.step === "newest" ? "Ini udah yang terbaru." : update?.step === "offline" ? "Belum bisa dicek. Cek internetnya, ya." : null;
  return (
    <section className="stack">
      {update?.version ? <UpdateCard update={update} /> : null}
      <div className="row between wrap">
        <p>
          <span className="strong">Versi {VERSION}</span>
          <span className="small soft" style={{ display: "block" }} role="status">
            {said}
          </span>
        </p>
        {update && !update.version ? (
          <button type="button" className="quiet" onClick={update.check} disabled={update.step === "checking"}>
            {update.step === "checking" ? "Lagi dicek" : "Cek versi baru"}
          </button>
        ) : null}
      </div>
    </section>
  );
}
