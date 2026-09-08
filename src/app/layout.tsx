import type { Metadata } from "next";
import { Amiri, Aref_Ruqaa, Inter, Instrument_Serif } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { IconRail } from "@/components/shell";

/**
 * next/font downloads and SELF-HOSTS these at build time — the browser never hits a
 * Google CDN at runtime, so the app still renders correctly with no network.
 */
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});
/** Display serif for headings, titles and quotes. Latin only — Amiri owns Arabic. */
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
  display: "swap",
});
/**
 * Ornate calligraphic Arabic (Ruqʿah style) for display use only — the surah name on
 * the hero and the daily card. Amiri still owns body scripture; this is a headline face.
 * Self-hosted at build time like the rest, so it works with the network unplugged.
 * Swap this one line for a licensed Thuluth face if one is added under public/fonts.
 */
const arefRuqaa = Aref_Ruqaa({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-aref-ruqaa",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ayah Study",
  description: "Themed Qur'an study: root work, occasion of revelation, and reflection.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    /*
      suppressHydrationWarning is required, not cosmetic: the theme script below stamps
      `data-theme` and `color-scheme` onto this element before React hydrates, so the
      server HTML and the client tree necessarily disagree here. The mismatch is the
      intended behaviour — suppressing it is how it is declared deliberate. It applies to
      this element's own attributes only, not to the tree beneath it.
    */
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${amiri.variable} ${instrumentSerif.variable} ${arefRuqaa.variable}`}
    >
      <body className="min-h-screen font-sans">
        {/*
          Runs before the body paints, so a stored "dark" never flashes light first. It
          must stay in sync with `apply()` in components/theme-toggle.tsx — same storage
          key, same attribute. Inline and blocking on purpose: deferring it reintroduces
          the flash this exists to prevent.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var c=localStorage.getItem("ayah-study-theme");var r=document.documentElement;if(c==="light"||c==="dark"){r.setAttribute("data-theme",c);r.style.colorScheme=c;}else{r.style.colorScheme="light dark";}}catch(e){}})();`,
          }}
        />
        <IconRail />

        {/*
          The rail is fixed at 72px on desktop and becomes a bottom tab bar below it, so
          the document reserves space on the matching side. Structure on this dashboard
          comes from the tonal seam between the two columns, not from borders — see
          design.md §2.
        */}
        <div className="min-h-screen pb-20 md:pb-0 md:pl-[72px]">{children}</div>

        <footer
          className="px-5 pb-24 pt-4 text-xs md:px-10 md:pb-10 md:pl-10"
          style={{ color: "var(--fg-subtle)" }}
        >
          Qur&apos;an text and translations, morphology and tafsir come from open datasets —
          see{" "}
          <Link href="/sources" className="underline">
            Sources
          </Link>{" "}
          for full attribution.
        </footer>
      </body>
    </html>
  );
}
