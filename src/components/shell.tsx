"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookMarked, Dices, Gamepad2, Library, NotebookPen } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

const NAV = [
  { href: "/daily", label: "Today", icon: Dices },
  { href: "/", label: "Study", icon: BookMarked },
  { href: "/play", label: "Play", icon: Gamepad2 },
  { href: "/journal", label: "Journal", icon: NotebookPen },
  { href: "/stats", label: "Progress", icon: BarChart3 },
  { href: "/sources", label: "Sources", icon: Library },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/study");
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * 72px fixed rail on desktop, bottom tab bar below `md`.
 *
 * Labels are visible on mobile and tooltips on desktop, but they are always in the DOM —
 * the active state is a filled pill AND an `aria-current`, never colour alone.
 */
export function IconRail() {
  const pathname = usePathname();

  return (
    <>
      {/* Desktop rail */}
      <nav
        aria-label="Main"
        className="fixed left-3 top-3 bottom-3 z-40 hidden w-[48px] flex-col items-center gap-1 rounded-[20px] py-4 md:flex"
        style={{ background: "var(--bg-raised)" }}
      >
        <Link
          href="/"
          aria-label="Ayah Study — home"
          className="display mb-4 text-lg leading-none"
          style={{ color: "var(--fg)" }}
        >
          ا
        </Link>

        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              title={label}
              className="group relative flex h-11 w-11 items-center justify-center rounded-full transition-colors"
              style={{
                background: active ? "var(--accent)" : "transparent",
                color: active ? "var(--accent-ink)" : "var(--fg-subtle)",
              }}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="sr-only">{label}</span>
              <span
                role="tooltip"
                className="pointer-events-none absolute left-full ml-3 hidden whitespace-nowrap rounded-md px-2 py-1 text-xs opacity-0 transition-opacity group-hover:opacity-100 lg:block"
                style={{ background: "var(--ink)", color: "var(--ink-fg)" }}
              >
                {label}
              </span>
            </Link>
          );
        })}

        {/* Pinned to the foot of the rail: a utility, not a destination. */}
        <ThemeToggle className="mt-auto" />
      </nav>

      {/* On mobile the tab bar is destinations only, so the toggle floats clear of it
          rather than reading as one more place to go. Hidden during a round of /play,
          where it would sit on top of the Arabic options. */}
      <div
        className={`fixed right-3 top-3 z-40 rounded-full md:hidden ${
          pathname.startsWith("/play/") ? "hidden" : ""
        }`}
        style={{ background: "var(--bg-raised)" }}
      >
        <ThemeToggle />
      </div>

      {/* Mobile tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t pb-[env(safe-area-inset-bottom)] md:hidden"
        style={{ background: "var(--bg-raised)", borderColor: "var(--border)" }}
      >
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className="flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium"
              style={{ color: active ? "var(--accent)" : "var(--fg-subtle)" }}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
