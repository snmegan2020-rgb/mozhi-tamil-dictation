import { useMemo, useState } from "react";
import { Download, Laptop, Moon, Search, Sun, Trash2 } from "lucide-react";
import type { TamilFontStyle, TranscriptDocument } from "../types/tamil";
import { computeTamilMetrics, formatRelativeDate } from "../utils/tamilHelpers";

interface SessionSidebarProps {
  documents: TranscriptDocument[];
  activeDocId: string;
  onSelectDoc: (id: string) => void;
  onDeleteDoc: (id: string) => void;
  onCreateDoc: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  fontStyle: TamilFontStyle;
  onChangeFontStyle: (style: TamilFontStyle) => void;
  onOpenLocalModal: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  onInstallPWA: () => Promise<boolean>;
}

export function SessionSidebar({
  documents,
  activeDocId,
  onSelectDoc,
  onDeleteDoc,
  onCreateDoc,
  isDark,
  onToggleTheme,
  fontStyle,
  onChangeFontStyle,
  onOpenLocalModal,
  isInstallable,
  isInstalled,
  onInstallPWA,
}: SessionSidebarProps) {
  const [query, setQuery] = useState("");

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (doc) =>
        doc.title.toLowerCase().includes(q) ||
        doc.tamilText.toLowerCase().includes(q)
    );
  }, [documents, query]);

  return (
    <aside className="flex w-64 lg:w-72 shrink-0 flex-col border-r border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved transcripts"
            aria-label="Search saved transcripts"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Transcripts ({filteredDocs.length})
          </span>
        </div>

        {filteredDocs.length === 0 ? (
          <div className="px-2 py-8 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {query.trim()
                ? "No transcripts match your search."
                : "Your dictated Tamil transcripts appear here automatically."}
            </p>
            {!query.trim() && (
              <button
                type="button"
                onClick={onCreateDoc}
                className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Create Blank Note
              </button>
            )}
          </div>
        ) : (
          <ul className="space-y-1">
            {filteredDocs.map((doc) => {
              const isActive = doc.id === activeDocId;
              const metrics = computeTamilMetrics(doc.tamilText);
              const preview = doc.tamilText.trim().slice(0, 64) || "Empty transcript";
              return (
                <li key={doc.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => onSelectDoc(doc.id)}
                    className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isActive
                        ? "bg-white text-slate-950 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700"
                        : "text-slate-700 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 pr-5">
                      <span className="truncate text-xs font-semibold">
                        {doc.title || "Untitled Transcript"}
                      </span>
                    </div>
                    <p
                      className={`mt-1 truncate text-xs text-slate-500 dark:text-slate-400 ${
                        fontStyle === "serif" ? "font-tamil-serif" : "font-tamil-sans"
                      }`}
                    >
                      {preview}
                    </p>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500 font-mono-tabular">
                      <span>{metrics.words} words</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeDate(doc.updatedAt)}</span>
                    </div>
                  </button>

                  {documents.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteDoc(doc.id);
                      }}
                      title="Delete transcript"
                      aria-label={`Delete ${doc.title}`}
                      className="absolute right-2 top-2.5 rounded p-1 text-slate-400 opacity-0 transition-opacity hover:bg-slate-200/70 hover:text-red-600 group-hover:opacity-100 focus:opacity-100 dark:hover:bg-slate-700 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Workspace Display Preferences */}
      <div className="border-t border-slate-200 p-4 space-y-3 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Tamil Script Face
          </span>
          <div className="flex items-center rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => onChangeFontStyle("sans")}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                fontStyle === "sans"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Sans
            </button>
            <button
              type="button"
              onClick={() => onChangeFontStyle("serif")}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                fontStyle === "serif"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Serif
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <span>{isDark ? "Dark Studio" : "Light Studio"}</span>
          {isDark ? (
            <Sun className="h-3.5 w-3.5 text-amber-400" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-slate-500" />
          )}
        </button>

        {!isInstalled && isInstallable && (
          <button
            type="button"
            onClick={() => void onInstallPWA()}
            className="flex w-full items-center justify-between rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <span>Install Desktop App</span>
            <Laptop className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenLocalModal}
          className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <span>Download / Run Locally</span>
          <Download className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
        </button>
      </div>
    </aside>
  );
}
