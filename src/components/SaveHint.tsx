import { Capacitor } from "@capacitor/core";

/** After the 1st, 5th, 20th, 40th... finished round. Often enough to be seen, too rare to nag. */
export const hintDue = (rounds: number) => rounds === 1 || rounds === 5 || (rounds > 0 && rounds % 20 === 0);

/** Says what is true: progress is saved here already, and only a backup survives losing this device. */
export function SaveHint({ onSave }: { onSave: () => void }) {
  const native = Capacitor.isNativePlatform();
  return (
    <section className="tonal stack" aria-labelledby="save-hint">
      <div>
        <h2 id="save-hint">Progresmu baru ada di {native ? "HP" : "perangkat"} ini</h2>
        <p className="soft small">
          {native ? "Kalau HP-nya ganti atau aplikasinya dihapus" : "Kalau ganti perangkat atau data browsernya dihapus"}, progresnya
          ikut hilang. Masuk dengan Google biar ada cadangannya. Boleh pakai akun orang tua.
        </p>
      </div>
      <button type="button" className="quiet full" onClick={onSave}>
        Simpan cadangan
      </button>
    </section>
  );
}
