import type { StudioTab } from "../types/tamil";

interface TopBarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  onNewTranscript: () => void;
}

const NAV_ITEMS: { id: StudioTab; label: string }[] = [
  { id: "dictation", label: "Dictation Studio" },
  { id: "transcribe", label: "Audio Transcribe" },
  { id: "converter", label: "Tanglish Converter" },
  { id: "scriptpad", label: "Tamil Script Pad" },
];

export function TopBar({ activeTab, onSelectTab, onNewTranscript }: TopBarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900">
      {/* Zone 1: Single-element wordmark */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onSelectTab("dictation");
        }}
        className="whitespace-nowrap shrink-0 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
      >
        Mozhi
      </a>

      {/* Zone 2: Single-line navigation links */}
      <nav aria-label="Primary workspace views" className="hidden md:flex items-center gap-6">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isActive
                  ? "text-slate-950 dark:text-white"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-700 dark:bg-blue-500"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onNewTranscript}
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          New Transcript
        </button>
      </div>
    </header>
  );
}
