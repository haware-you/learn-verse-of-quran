import type { Metadata } from "next";
import { Rubik } from "next/font/google";
import { FocusCanvas } from "@/components/canvas";
import "./play.css";

/** No `weight` list: Rubik is one variable file, and listing weights breaks the build. */
const rubik = Rubik({ subsets: ["latin"], variable: "--font-rubik", display: "swap" });

export const metadata: Metadata = { title: "Tebak — Ayah Study" };

/** The game has its own look and speaks Indonesian. Both stop at this wrapper. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div lang="id" className={`play ${rubik.variable}`}>
      <FocusCanvas>{children}</FocusCanvas>
    </div>
  );
}
