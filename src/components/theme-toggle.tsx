"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

type ThemeChoice = "light" | "dark" | "system";

const ORDER: ThemeChoice[] = ["system", "light", "dark"];
const META = {
  system: { icon: Monitor, label: "Theme: follow system" },
  light: { icon: Sun, label: "Theme: light" },
  dark: { icon: Moon, label: "Theme: dark" },
} as const;

const THEME_STORAGE_KEY = "ayah-study-theme";

/**
 * Writes the choice to the <html> element the same way the pre-hydration script in
 * layout.tsx does, so the two can never disagree. "system" removes the attribute
 * entirely and lets the `prefers-color-scheme` block in globals.css take over.
 */
function apply(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "system") {
    root.removeAttribute("data-theme");
    root.style.colorScheme = "light dark";
  } else {
    root.setAttribute("data-theme", choice);
    root.style.colorScheme = choice;
  }
}

/* localStorage as an external store, so the stored choice is read during hydration
   without a setState-in-effect. The server snapshot is always "system": the server
   cannot read localStorage, so committing to anything else would guarantee a mismatch. */
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function readChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") return stored;
  } catch {
    /* private mode / blocked storage — the system default is a fine answer */
  }
  return "system";
}

function writeChoice(next: ThemeChoice) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    /* the theme still applies for this page view */
  }
  listeners.forEach((cb) => cb());
}

/**
 * Cycles system → light → dark. Three states rather than two because a plain toggle
 * strands anyone whose OS already switches at dusk — "system" has to stay reachable.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const choice = useSyncExternalStore<ThemeChoice>(subscribe, readChoice, () => "system");

  function cycle() {
    const next = ORDER[(ORDER.indexOf(choice) + 1) % ORDER.length];
    apply(next);
    writeChoice(next);
  }

  const { icon: Icon, label } = META[choice];

  return (
    <button
      type="button"
      onClick={cycle}
      title={label}
      aria-label={label}
      className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${className}`}
      style={{ color: "var(--fg-subtle)" }}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </button>
  );
}
