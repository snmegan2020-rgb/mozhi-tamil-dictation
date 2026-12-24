import { useState } from "react";
import { Check, Download, FolderArchive, Laptop, Terminal, X } from "lucide-react";

interface LocalDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstallPWA: () => Promise<boolean>;
}

export function LocalDownloadModal({
  isOpen,
  onClose,
  isInstallable,
  isInstalled,
  isIOS,
  onInstallPWA,
}: LocalDownloadModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDownloadZip = async () => {
    setDownloading(true);
    setError(null);
    try {
      const res = await fetch("/api/download-source");
      if (!res.ok) {
        throw new Error("Could not generate local app archive.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "mozhi-tamil-dictation-local.zip";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      setDownloaded(true);
      window.setTimeout(() => setDownloaded(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="local-download-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2
              id="local-download-title"
              className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Run Mozhi on Your Local Machine
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Download the full runnable Node.js desktop bundle or install Mozhi as a standalone desktop window.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {/* Option 1: Download Full Runnable Source Archive */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <FolderArchive className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                <span>Local App Bundle (.ZIP)</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Includes the complete React + Express + WebSocket app, Windows (<code>start-local.bat</code>) &amp; macOS/Linux (<code>start-local.sh</code>) launchers, and setup guide.
              </p>

              <ol className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex gap-2">
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">01.</span>
                  <span>Unzip and install Node.js 20+ if needed.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">02.</span>
                  <span>Copy <code>.env.example</code> to <code>.env</code> and set <code>GEMINI_API_KEY</code>.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">03.</span>
                  <span>Run <code>npm install &amp;&amp; npm run dev</code> (or launch script).</span>
                </li>
              </ol>
            </div>

            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadZip()}
              className="mt-5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {downloaded ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Downloaded .ZIP</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span>{downloading ? "Packaging..." : "Download App (.ZIP)"}</span>
                </>
              )}
            </button>
          </div>

          {/* Option 2: Install as Standalone Desktop Window (PWA) */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/50">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Laptop className="h-4 w-4 text-slate-700 dark:text-slate-300" />
                <span>Standalone Desktop Window</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Install Mozhi directly onto your desktop dock or Start Menu as an isolated window with cached offline UI, Tamil Script Pad, and saved transcripts.
              </p>

              {isInstalled ? (
                <div className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-xs text-green-800 dark:border-green-900/60 dark:bg-green-950/40 dark:text-green-200">
                  Mozhi is currently running as an installed standalone app.
                </div>
              ) : isIOS ? (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  1. Tap the <strong>Share</strong> icon in Safari.<br />
                  2. Select <strong>Add to Home Screen</strong>.
                </div>
              ) : !isInstallable ? (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                    <Terminal className="h-3.5 w-3.5" />
                    <span>Browser Install Tip</span>
                  </div>
                  <p className="mt-1 leading-relaxed">
                    Open Mozhi directly in Chrome or Edge (outside an embedded preview frame) and click the install icon in the address bar, or use Safari <strong>File → Add to Dock</strong> on macOS.
                  </p>
                </div>
              ) : null}
            </div>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => void onInstallPWA()}
                className="mt-5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                <Laptop className="h-4 w-4" />
                <span>Install Desktop App</span>
              </button>
            )}
          </div>
        </div>

        {error && (
          <p className="mt-4 text-xs text-red-600 dark:text-red-400">{error}</p>
        )}
      </div>
    </div>
  );
}
