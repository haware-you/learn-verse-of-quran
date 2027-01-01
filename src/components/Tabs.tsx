import { ChartNoAxesColumn, Languages, Lamp, Route, Settings2 } from "lucide-react";
import { feel } from "../lib/feel.ts";

export type Tab = "home" | "path" | "words" | "progress" | "settings";

const TABS = [
  { id: "home", label: "Main", Icon: Lamp },
  { id: "path", label: "Jalur", Icon: Route },
  { id: "words", label: "Arti", Icon: Languages },
  { id: "progress", label: "Progres", Icon: ChartNoAxesColumn },
  { id: "settings", label: "Atur", Icon: Settings2 },
] as const;
export const TAB_ORDER: Tab[] = TABS.map((t) => t.id);

/** A felt bar with a dip that slides to the active tab, and a button that hops into it. */
export function Tabs({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const at = TABS.findIndex((t) => t.id === tab);
  const { Icon: Active } = TABS[at];
  return (
    <>
    {/* Only wide screens have room for the name. */}
    <p className="brand display">MurajaahKu</p>
    <nav
      className="tabs"
      aria-label="Menu utama"
      style={{ "--x": `${((at + 0.5) * 100) / TABS.length}%`, "--at": at } as React.CSSProperties}
    >
      <div className="tabs-clip" aria-hidden="true">
        <div className="tabs-strip">
          <svg viewBox="0 0 104 72">
            <path d="M0 0C14 0 17 5 20 14C25 31 37 40 52 40C67 40 79 31 84 14C87 5 90 0 104 0V72H0Z" />
          </svg>
        </div>
      </div>
      <div className="tabs-button" aria-hidden="true">
        {/* The key restarts the hop on every change. */}
        <span key={tab} className="hop">
          <Active size={24} />
        </span>
      </div>
      <ul>
        {TABS.map(({ id, label, Icon }) => (
          <li key={id}>
            <button type="button" className="tab" aria-current={id === tab ? "page" : undefined} onClick={() => {
                if (id !== tab) feel.tap();
                onTab(id);
              }}>
              <Icon size={22} aria-hidden="true" />
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
    </>
  );
}
