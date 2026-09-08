import { FocusCanvas } from "@/components/canvas";

/**
 * The study flow drops the split canvas. Stage work is the only thing on screen —
 * no rail, no cards, nothing competing with the passage.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <FocusCanvas>{children}</FocusCanvas>;
}
