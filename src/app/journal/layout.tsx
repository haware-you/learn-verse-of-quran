import { WideCanvas } from "@/components/canvas";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <WideCanvas>{children}</WideCanvas>;
}
