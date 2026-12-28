import { useEffect, useRef, useState } from "react";
import { feel } from "../lib/feel.ts";
import { Lantern } from "./Lantern.tsx";

const ENOUGH = 64;
const FURTHEST = 96;
/** Long enough to see that something happened. */
const SHORTEST_MS = 700;
const NOTE_MS = 1800;

/**
 * Pull down at the top of a tab: a lantern comes down and fills. The page stays where it is,
 * because it can hold verses. Touch only; `onRefresh` says whether it reached what it needed.
 */
export function PullToRefresh({ onRefresh }: { onRefresh: () => Promise<boolean> }) {
  const [pull, setPull] = useState(0);
  const [phase, setPhase] = useState<"idle" | "pulling" | "busy" | "ok" | "failed">("idle");
  const refresh = useRef(onRefresh);
  refresh.current = onRefresh;

  useEffect(() => {
    let from: { x: number; y: number } | null = null;
    let far = 0;
    let busy = false;
    let gone = false;
    let timer = 0;

    const start = (e: TouchEvent) => {
      from = null;
      if (busy || e.touches.length !== 1 || window.scrollY > 0 || document.querySelector("dialog[open]")) return;
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      far = 0;
    };
    const move = (e: TouchEvent) => {
      if (!from) return;
      const dy = e.touches[0].clientY - from.y;
      const dx = Math.abs(e.touches[0].clientX - from.x);
      if (far === 0 && (dy < 0 || dx > Math.abs(dy))) return void (from = null);
      if (dy < 8 && far === 0) return;
      // Keeps the browser's own reload from starting as well.
      if (e.cancelable) e.preventDefault();
      const next = Math.min(FURTHEST, Math.max(1, dy * 0.5));
      if (next >= ENOUGH && far < ENOUGH) feel.tap();
      far = next;
      clearTimeout(timer);
      setPhase("pulling");
      setPull(next);
    };
    const end = async () => {
      if (!from) return;
      from = null;
      if (far === 0) return;
      if (far < ENOUGH) {
        setPull(0);
        setPhase("idle");
        return;
      }
      busy = true;
      setPull(ENOUGH);
      setPhase("busy");
      const [ok] = await Promise.all([refresh.current().catch(() => false), new Promise((r) => setTimeout(r, SHORTEST_MS))]);
      busy = false;
      if (gone) return;
      setPhase(ok ? "ok" : "failed");
      timer = window.setTimeout(() => {
        setPull(0);
        setPhase("idle");
      }, NOTE_MS);
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", end);
    window.addEventListener("touchcancel", end);
    return () => {
      gone = true;
      clearTimeout(timer);
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
      window.removeEventListener("touchcancel", end);
    };
  }, []);

  return (
    <div className="pull" data-phase={phase} style={{ "--pull": `${pull}px`, "--seen": Math.min(1, pull / ENOUGH) } as React.CSSProperties}>
      {pull > 0 ? <Lantern fill={Math.min(1, pull / ENOUGH)} size={26} sway={phase === "busy"} /> : null}
      <span role="status">
        {phase === "busy" ? "Sebentar…" : phase === "ok" ? "Udah yang terbaru" : phase === "failed" ? "Belum bisa nyambung. Cek internet kamu." : null}
      </span>
    </div>
  );
}
