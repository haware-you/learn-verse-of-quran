import { MAX_NAME } from "../lib/storage.ts";

export function NameField({ id, name, onName, onBlur }: { id: string; name: string; onName: (name: string) => void; onBlur?: () => void }) {
  return (
    <input
      id={id}
      className="field"
      type="text"
      value={name}
      maxLength={MAX_NAME}
      placeholder="Nama panggilanmu"
      autoComplete="nickname"
      autoCapitalize="words"
      spellCheck={false}
      enterKeyHint="done"
      onChange={(e) => onName(e.target.value)}
      onBlur={onBlur}
    />
  );
}
