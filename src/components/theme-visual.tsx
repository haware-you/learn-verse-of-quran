import {
  BookOpen,
  Coins,
  HandHeart,
  Handshake,
  Hourglass,
  House,
  Megaphone,
  Mountain,
  Scale,
  Sparkles,
  Sprout,
  Sun,
  type LucideIcon,
} from "lucide-react";
import type { ThemeIcon } from "@/lib/theme-tokens";
import { themeArtImage } from "@/lib/theme-art";

/**
 * Colour is NEVER the sole carrier of theme identity.
 *
 * Twelve hues is past the point where colour alone reads reliably, and roughly 8% of men
 * have some form of colour vision deficiency. Every themed element therefore renders the
 * icon and the name alongside the colour. `akhirah` (cool, dark) and `sabr` (warm, mid)
 * are both near-neutral and separate by temperature rather than hue — which is precisely
 * why they cannot rely on colour.
 */
const ICONS: Record<ThemeIcon, LucideIcon> = {
  scale: Scale,
  stars: Sparkles,
  "book-open": BookOpen,
  sun: Sun,
  handshake: Handshake,
  coins: Coins,
  hourglass: Hourglass,
  hands: HandHeart,
  mountain: Mountain,
  megaphone: Megaphone,
  home: House,
  sprout: Sprout,
};

export function ThemeIconGlyph({
  icon,
  className = "h-4 w-4",
}: {
  icon: ThemeIcon;
  className?: string;
}) {
  const Glyph = ICONS[icon] ?? BookOpen;
  return <Glyph className={className} aria-hidden="true" />;
}

/** The CSS custom property holding this theme's colour. */
export const themeVar = (id: string) => `var(--theme-${id}, var(--accent))`;

/**
 * Fixed hand-painted backdrop for the active theme.
 *
 * Renders nothing when the theme has no art yet, so this is safe to mount everywhere
 * while `public/theme-art/` is still filling up.
 *
 * The layer is `aria-hidden` and non-interactive: it carries no information. Theme
 * identity is still carried by the icon, the name and the colour, exactly as before —
 * a backdrop that were load-bearing would fail the same colour-alone test the rest of
 * this file exists to satisfy.
 */
export function ThemeBackdrop({ id }: { id: string }) {
  const image = themeArtImage(id);
  if (image === "none") return null;

  return (
    <div
      aria-hidden="true"
      className="theme-backdrop"
      style={
        {
          backgroundImage: image,
          // The single accent the cold base art deliberately leaves out.
          "--theme-art-accent": `color-mix(in srgb, ${themeVar(id)} 45%, transparent)`,
        } as React.CSSProperties
      }
    />
  );
}

export function ThemeBadge({
  id,
  name,
  icon,
  size = "md",
}: {
  id: string;
  name: string;
  icon: ThemeIcon;
  size?: "sm" | "md";
}) {
  const sm = size === "sm";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${
        sm ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
      style={{
        color: themeVar(id),
        borderColor: themeVar(id),
        // A very low-alpha tint only — never a saturated fill behind text.
        backgroundColor: `color-mix(in srgb, ${themeVar(id)} 10%, transparent)`,
      }}
    >
      <ThemeIconGlyph icon={icon} className={sm ? "h-3 w-3" : "h-3.5 w-3.5"} />
      {name}
    </span>
  );
}

/** Small colour dot + icon, for dense lists like the journal. */
export function ThemeDot({ id, icon }: { id: string; icon: ThemeIcon }) {
  return (
    <span
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
      style={{
        color: themeVar(id),
        backgroundColor: `color-mix(in srgb, ${themeVar(id)} 14%, transparent)`,
      }}
    >
      <ThemeIconGlyph icon={icon} className="h-3.5 w-3.5" />
    </span>
  );
}
