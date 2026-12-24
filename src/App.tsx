import { useCallback, useEffect, useState } from "react";
import { Download, WifiOff } from "lucide-react";
import { AudioTranscribeView } from "./components/AudioTranscribeView";
import { DictationStudio } from "./components/DictationStudio";
import { LocalDownloadModal } from "./components/LocalDownloadModal";
import { SessionSidebar } from "./components/SessionSidebar";
import { TamilScriptPadView } from "./components/TamilScriptPadView";
import { TanglishConverterView } from "./components/TanglishConverterView";
import { TopBar } from "./components/TopBar";
import { useOnlineStatus } from "./hooks/useOnlineStatus";
import { usePWAInstall } from "./hooks/usePWAInstall";
import type {
  DocumentPatch,
  StudioTab,
  TamilFontStyle,
  TranscriptDocument,
} from "./types/tamil";

const STORAGE_DOCS_KEY = "mozhi_tamil_docs_v1";
const STORAGE_THEME_KEY = "mozhi_theme_v1";
const STORAGE_FONT_KEY = "mozhi_font_style_v1";

function createEmptyDocument(index = 1): TranscriptDocument {
  const now = Date.now();
  return {
    id: `doc_${now}_${Math.random().toString(36).slice(2, 7)}`,
    title: index === 1 ? "Tamil Dictation Session" : `Tamil Transcript ${index}`,
    tamilText: "",
    mode: "tamil",
    createdAt: now,
    updatedAt: now,
  };
}

function loadInitialDocuments(): TranscriptDocument[] {
  try {
    const raw = localStorage.getItem(STORAGE_DOCS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return [createEmptyDocument(1)];
}

export default function App() {
  const [documents, setDocuments] = useState<TranscriptDocument[]>(loadInitialDocuments);
  const [activeDocId, setActiveDocId] = useState<string>(() => documents[0]?.id ?? "");
  const [activeTab, setActiveTab] = useState<StudioTab>("dictation");
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === "dark";
    } catch {
      return false;
    }
  });
  const [fontStyle, setFontStyle] = useState<TamilFontStyle>(() => {
    try {
      return localStorage.getItem(STORAGE_FONT_KEY) === "serif" ? "serif" : "sans";
    } catch {
      return "sans";
    }
  });
  const [localModalOpen, setLocalModalOpen] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, isDark ? "dark" : "light");
    } catch {
      // Ignore storage write errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FONT_KEY, fontStyle);
    } catch {
      // Ignore storage write errors
    }
  }, [fontStyle]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(documents));
    } catch {
      // Ignore storage write errors
    }
  }, [documents]);

  const activeDoc =
    documents.find((d) => d.id === activeDocId) ?? documents[0];

  const handleUpdateDocument = useCallback(
    (patch: DocumentPatch) => {
      if (!activeDoc) return;
      setDocuments((prev) =>
        prev.map((doc) =>
          doc.id === activeDoc.id
            ? {
                ...doc,
                ...(typeof patch === "function" ? patch(doc) : patch),
                updatedAt: Date.now(),
              }
            : doc
        )
      );
    },
    [activeDoc]
  );

  const handleCreateNewDoc = useCallback(() => {
    const nextDoc = createEmptyDocument(documents.length + 1);
    setDocuments((prev) => [nextDoc, ...prev]);
    setActiveDocId(nextDoc.id);
    setActiveTab("dictation");
  }, [documents.length]);

  const handleDeleteDoc = useCallback(
    (id: string) => {
      setDocuments((prev) => {
        const remaining = prev.filter((d) => d.id !== id);
        if (remaining.length === 0) {
          const fresh = createEmptyDocument(1);
          setActiveDocId(fresh.id);
          return [fresh];
        }
        if (activeDocId === id) {
          setActiveDocId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeDocId]
  );

  const handleSendToStudio = useCallback(
    (
      tamilText: string,
      title: string,
      romanization?: string,
      englishMeaning?: string
    ) => {
      if (!activeDoc) return;
      const shouldCreateNew = activeDoc.tamilText.trim().length > 0;
      if (shouldCreateNew) {
        const now = Date.now();
        const newDoc: TranscriptDocument = {
          id: `doc_${now}_${Math.random().toString(36).slice(2, 7)}`,
          title,
          tamilText,
          romanization,
          englishMeaning,
          mode: "tamil",
          createdAt: now,
          updatedAt: now,
        };
        setDocuments((prev) => [newDoc, ...prev]);
        setActiveDocId(newDoc.id);
      } else {
        handleUpdateDocument({
          title: activeDoc.title === "Tamil Dictation Session" ? title : activeDoc.title,
          tamilText,
          romanization,
          englishMeaning,
        });
      }
      setActiveTab("dictation");
    },
    [activeDoc, handleUpdateDocument]
  );

  const handleInsertIntoActive = useCallback(
    (snippet: string) => {
      if (!activeDoc) return;
      const existing = activeDoc.tamilText;
      const spacer = existing.length > 0 && !/[\s\n]$/.test(existing) ? " " : "";
      handleUpdateDocument({ tamilText: `${existing}${spacer}${snippet}` });
    },
    [activeDoc, handleUpdateDocument]
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onNewTranscript={handleCreateNewDoc}
      />

      {/* Compact mobile/narrow-window navigation strip */}
      <div className="flex md:hidden items-center gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            { id: "dictation", label: "Dictation" },
            { id: "transcribe", label: "Audio File" },
            { id: "converter", label: "Tanglish" },
            { id: "scriptpad", label: "Script Pad" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              activeTab === item.id
                ? "bg-slate-900 text-white dark:bg-blue-600"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setLocalModalOpen(true)}
          className="ml-auto inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200"
        >
          <Download className="h-3 w-3" />
          <span>Run Locally</span>
        </button>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="hidden md:flex">
          <SessionSidebar
            documents={documents}
            activeDocId={activeDoc?.id ?? ""}
            onSelectDoc={(id) => {
              setActiveDocId(id);
              setActiveTab("dictation");
            }}
            onDeleteDoc={handleDeleteDoc}
            onCreateDoc={handleCreateNewDoc}
            isDark={isDark}
            onToggleTheme={() => setIsDark((d) => !d)}
            fontStyle={fontStyle}
            onChangeFontStyle={setFontStyle}
            onOpenLocalModal={() => setLocalModalOpen(true)}
            isInstallable={isInstallable}
            isInstalled={isInstalled}
            onInstallPWA={install}
          />
        </div>

        <main className="flex min-w-0 flex-1 flex-col">
          {activeTab === "dictation" && activeDoc && (
            <DictationStudio
              document={activeDoc}
              onUpdateDocument={handleUpdateDocument}
              fontStyle={fontStyle}
              isDark={isDark}
            />
          )}

          {activeTab === "transcribe" && (
            <AudioTranscribeView
              fontStyle={fontStyle}
              onSendToStudio={handleSendToStudio}
            />
          )}

          {activeTab === "converter" && (
            <TanglishConverterView
              fontStyle={fontStyle}
              onSendToStudio={handleSendToStudio}
            />
          )}

          {activeTab === "scriptpad" && (
            <TamilScriptPadView
              fontStyle={fontStyle}
              onInsertIntoActive={handleInsertIntoActive}
              onGoToStudio={() => setActiveTab("dictation")}
            />
          )}
        </main>
      </div>

      <LocalDownloadModal
        isOpen={localModalOpen}
        onClose={() => setLocalModalOpen(false)}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        onInstallPWA={install}
      />

      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 shadow-lg dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
        >
          <WifiOff className="h-3.5 w-3.5" />
          <span>Offline Mode — Cached UI, Script Pad, and Browser ta-IN available</span>
        </div>
      )}
    </div>
  );
}
