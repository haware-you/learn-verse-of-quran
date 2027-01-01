import { flushSync } from "react-dom";
import { feel } from "./feel.ts";

/** Movements that CSS alone cannot make. Each one reports something, and none of them moves a verse. */

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where the last press was, so a new screen can open from under the finger. */
let pressed = { x: 0, y: 0 };

/** Controls that lean towards the finger. Word and verse tiles are left out: they hold Qur'an text. */
const LEANS = ".btn, .quiet, .google, .option, .tile[data-moves='true']";

const SWING: Keyframe[] = [0, 16, -12, 8, -5, 2, 0].map((deg) => ({ transform: `rotate(${deg}deg)` }));
const HOP: Keyframe[] = [
  { transform: "none" },
  { transform: "scale(1.1, 0.86)", offset: 0.18 },
  { transform: "translateY(-16px) scale(0.95, 1.07) rotate(-4deg)", offset: 0.5 },
  { transform: "scale(1.06, 0.93)", offset: 0.8 },
  { transform: "none" },
];

function onPress(e: PointerEvent) {
  pressed = { x: e.clientX, y: e.clientY };
  const target = e.target as Element;
  const control = target.closest<HTMLElement>(LEANS);
  if (control) {
    const r = control.getBoundingClientRect();
    control.style.setProperty("--lean-x", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(2));
    control.style.setProperty("--lean-y", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(2));
  }
  if (calm()) return;
  // Just for fun: the lantern swings and the guide hops when touched. Nothing depends on it.
  const lantern = target.closest(".hero .lantern") ?? target.closest(".stop > button")?.querySelector(".lantern");
  const guide = target.closest(".guide");
  lantern?.animate(SWING, { duration: 1100, easing: "ease-out" });
  guide?.animate(HOP, { duration: 460, easing: "ease-out" });
  if (guide || target.closest(".hero .lantern")) feel.tap();
}

export function listenForPresses() {
  document.addEventListener("pointerdown", onPress, { passive: true });
  return () => document.removeEventListener("pointerdown", onPress);
}

const LIGHT = ["var(--sun)", "#fff6df", "var(--patch)"];

/**
 * Sparks of lantern light from the middle of an element. `way` keeps them off a verse nearby:
 * "down" never rises above where it started.
 */
export function sparks(from: Element | null | undefined, count: number, reach: number, way: "around" | "down" = "around", delay = 0) {
  if (!from || calm()) return;
  const r = from.getBoundingClientRect();
  const box = document.createElement("div");
  box.className = "sparks";
  box.setAttribute("aria-hidden", "true");
  box.style.left = `${r.left + r.width / 2}px`;
  box.style.top = `${r.top + r.height / 2}px`;
  const flights = Array.from({ length: count }, (_, i) => {
    const spark = document.createElement("i");
    spark.style.background = LIGHT[i % LIGHT.length];
    box.append(spark);
    const angle = way === "down" ? (Math.PI * (i + 0.5)) / count : (Math.PI * 2 * i) / count + 0.3;
    const far = reach * (i % 2 ? 1 : 0.68);
    const at = (k: number, scale: number) =>
      `translate(${(Math.cos(angle) * far * k).toFixed(1)}px, ${(Math.sin(angle) * far * k).toFixed(1)}px) rotate(${(angle * 180) / Math.PI}deg) scale(${scale})`;
    return spark.animate(
      [
        { transform: at(0.15, 0.4), opacity: 0 },
        { transform: at(0.55, 1.15), opacity: 1, offset: 0.3 },
        { transform: at(1, 0), opacity: 1 },
      ],
      { duration: 860, delay, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" },
    ).finished;
  });
  document.body.append(box);
  void Promise.allSettled(flights).then(() => box.remove());
}

/** The next screen opens as a circle from the last press. Older browsers just switch. */
export function openFromPress(change: () => void) {
  if (!document.startViewTransition || calm()) return change();
  const root = document.documentElement;
  root.style.setProperty("--press-x", `${pressed.x || innerWidth / 2}px`);
  root.style.setProperty("--press-y", `${pressed.y || innerHeight / 2}px`);
  root.dataset.opening = "";
  const opening = document.startViewTransition(() => flushSync(change));
  opening.ready.catch(() => {});
  opening.finished.catch(() => {}).finally(() => delete root.dataset.opening);
}
