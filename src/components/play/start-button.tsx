"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function StartButton({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="play-btn" disabled={pending}>
      {pending ? "Menyiapkan soal…" : children}
    </button>
  );
}
