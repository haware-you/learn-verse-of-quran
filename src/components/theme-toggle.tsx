"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

export type ThemeChoice = "light" | "dark" | "system";

const ORDER: ThemeChoice[] = ["system", "light", "dark"];
const META = {
  system: { icon: Monitor, label: "Theme: follow system" },
  light: { icon: Sun, label: "Theme: light" },
  dark: { icon: Moon, label: "Theme: dark" },
} as const;

export const THEME_STORAGE_KEY = "ayah-study-theme";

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

/**
 * Cycles system → light → dark. Three states rather than two because a plain toggle
 * strands anyone whose OS already switches at dusk — "system" has to stay reachable.
 *
 * Renders the system icon until mounted: the stored choice lives in localStorage, which
 * the server cannot read, so committing to an icon during SSR would guarantee a mismatch.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [choice, setChoice] = useState<ThemeChoice>("system");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark" || stored === "system") {
        setChoice(stored);
      }
    } catch {
      /* private mode / blocked storage — the system default is a fine answer */
    }
  }, []);

  function cycle() {
    const next = ORDER[(ORDER.indexOf(choice) + 1) % ORDER.length];
    setChoice(next);
    apply(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* the theme still applies for this page view */
    }
  }

  const { icon: Icon, label } = META[mounted ? choice : "system"];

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
