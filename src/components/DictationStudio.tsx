import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eraser,
  Languages,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { useLiveDictation } from "../hooks/useLiveDictation";
import type {
  DictationMode,
  DocumentPatch,
  TamilConversionResult,
  TamilFontStyle,
  TranscriptDocument,
} from "../types/tamil";
import {
  TAMIL_PUNCTUATION_SNIPPETS,
  computeTamilMetrics,
  downloadTextFile,
  formatDuration,
} from "../utils/tamilHelpers";
import { AudioWaveform } from "./AudioWaveform";

interface DictationStudioProps {
  document: TranscriptDocument;
  onUpdateDocument: (patch: DocumentPatch) => void;
  fontStyle: TamilFontStyle;
  isDark: boolean;
}

const MODE_OPTIONS: { id: DictationMode; label: string; hint: string }[] = [
  {
    id: "tamil",
    label: "Tamil Voice",
    hint: "Speak Tamil directly into Tamil Unicode script (Gemini Live)",
  },
  {
    id: "auto",
    label: "Auto-Detect",
    hint: "Bilingual Tamil and English speech recognition",
  },
  {
    id: "en_to_ta",
    label: "English → Tamil",
    hint: "Speak in English and transcribe directly into Tamil script",
  },
  {
    id: "browser_tamil",
    label: "Browser ta-IN",
    hint: "Zero-latency native browser Tamil speech recognition",
  },
];

export function DictationStudio({
  document,
  onUpdateDocument,
  fontStyle,
  isDark,
}: DictationStudioProps) {
  const [fontSize, setFontSize] = useState<18 | 22 | 28>(22);
  const [copied, setCopied] = useState(false);
  const [aiBusyAction, setAiBusyAction] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [glossResult, setGlossResult] = useState<TamilConversionResult | null>(
    document.romanization || document.englishMeaning
      ? {
          tamilText: document.tamilText,
          romanization: document.romanization ?? "",
          englishMeaning: document.englishMeaning ?? "",
          notes: "",
        }
      : null
  );
  const [isPlayingTts, setIsPlayingTts] = useState(false);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const mode: DictationMode =
    document.mode === "audio_file" || document.mode === "converter"
      ? "tamil"
      : document.mode;

  const handleCommitText = useCallback(
    (incoming: string, appendSpace = true) => {
      onUpdateDocument((doc) => {
        const current = doc.tamilText;
        const needsSpace =
          appendSpace && current.length > 0 && !/[\s\n]$/.test(current);
        return { tamilText: `${current}${needsSpace ? " " : ""}${incoming}` };
      });
    },
    [onUpdateDocument]
  );

  const {
    isRecording,
    isConnecting,
    interimText,
    sourceInterimText,
    elapsedSeconds,
    error: dictationError,
    analyserNode,
    start,
    stop,
    clearError,
  } = useLiveDictation({
    mode,
    onCommitText: handleCommitText,
  });

  // Reset gloss panel when switching documents
  useEffect(() => {
    setGlossResult(
      document.romanization || document.englishMeaning
        ? {
            tamilText: document.tamilText,
            romanization: document.romanization ?? "",
            englishMeaning: document.englishMeaning ?? "",
            notes: "",
          }
        : null
    );
    setAiError(null);
  }, [document.id]);

  // Keyboard shortcut: Ctrl/Cmd + M toggles dictation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "m") {
        e.preventDefault();
        if (isRecording) {
          stop();
        } else if (!isConnecting) {
          void start();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isRecording, isConnecting, start, stop]);

  const handleCopy = async () => {
    if (!document.tamilText.trim()) return;
    try {
      await navigator.clipboard.writeText(document.tamilText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setAiError("Unable to access clipboard.");
    }
  };

  const handleExport = () => {
    if (!document.tamilText.trim()) return;
    const safeName = (document.title || "tamil-transcript")
      .toLowerCase()
      .replace(/[^a-z0-9\u0B80-\u0BFF]+/gi, "-")
      .replace(/^-|-$/g, "");
    downloadTextFile(`${safeName || "tamil-transcript"}.txt`, document.tamilText);
  };

  const runTamilConversion = async (
    action: "polish_formal" | "polish_spoken" | "romanize_gloss"
  ) => {
    if (!document.tamilText.trim() || aiBusyAction) return;
    setAiBusyAction(action);
    setAiError(null);

    try {
      const res = await fetch("/api/tamil/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: document.tamilText, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Conversion failed.");
      }

      if (action === "romanize_gloss") {
        setGlossResult(data);
        onUpdateDocument({
          romanization: data.romanization,
          englishMeaning: data.englishMeaning,
        });
      } else {
        onUpdateDocument({
          tamilText: data.tamilText || document.tamilText,
          romanization: data.romanization,
          englishMeaning: data.englishMeaning,
        });
        setGlossResult(data);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Unable to process Tamil text.");
    } finally {
      setAiBusyAction(null);
    }
  };

  const handlePlayTts = async () => {
    if (isPlayingTts && audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
      setIsPlayingTts(false);
      return;
    }

    if (!document.tamilText.trim() || aiBusyAction) return;
    setAiBusyAction("tts");
    setAiError(null);

    try {
      const res = await fetch("/api/tamil/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: document.tamilText }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Audio synthesis failed.");
      }

      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      audioPlayerRef.current = audio;
      setIsPlayingTts(true);
      audio.onended = () => {
        setIsPlayingTts(false);
        audioPlayerRef.current = null;
      };
      audio.onerror = () => {
        setIsPlayingTts(false);
        audioPlayerRef.current = null;
        setAiError("Could not play synthesized Tamil audio.");
      };
      await audio.play();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Audio playback failed.");
      setIsPlayingTts(false);
    } finally {
      setAiBusyAction(null);
    }
  };

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      handleCommitText(snippet, true);
      return;
    }
    const startPos = el.selectionStart ?? document.tamilText.length;
    const endPos = el.selectionEnd ?? document.tamilText.length;
    const before = document.tamilText.slice(0, startPos);
    const after = document.tamilText.slice(endPos);
    const spaceBefore = before.length > 0 && !/[\s\n]$/.test(before) ? " " : "";
    const spaceAfter = after.length > 0 && !/^[\s\n]/.test(after) ? " " : "";
    const next = `${before}${spaceBefore}${snippet}${spaceAfter}${after}`;
    onUpdateDocument({ tamilText: next });
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = before.length + spaceBefore.length + snippet.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const metrics = computeTamilMetrics(document.tamilText);
  const currentModeInfo = MODE_OPTIONS.find((m) => m.id === mode) ?? MODE_OPTIONS[0];
  const activeError = dictationError || aiError;

  return (
    <div className="flex flex-1 flex-col overflow-y-auto bg-white dark:bg-slate-950">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-6 lg:px-10">
        {/* Document Header & Mode Selector */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={document.title}
              onChange={(e) => onUpdateDocument({ title: e.target.value })}
              placeholder="Untitled Tamil Transcript"
              aria-label="Transcript title"
              className="w-full bg-transparent text-xl font-bold tracking-tight text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
            />
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {currentModeInfo.hint}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Dictation input mode"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  disabled={isRecording || isConnecting}
                  onClick={() => onUpdateDocument({ mode: opt.id })}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-60 ${
                    active
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Dictation Instrument Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => (isRecording ? stop() : void start())}
              disabled={isConnecting}
              className={`inline-flex min-h-11 items-center gap-2.5 rounded-lg px-5 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                isRecording
                  ? "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600"
                  : "bg-blue-700 text-white hover:bg-blue-800 focus-visible:ring-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
              }`}
            >
              {isConnecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Connecting</span>
                </>
              ) : isRecording ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  <span>Stop Dictation</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  <span>Start Dictation</span>
                </>
              )}
            </button>

            <div className="flex flex-col">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <span>
                  {isConnecting
                    ? "Opening audio stream..."
                    : isRecording
                    ? "Recording live speech"
                    : "Ready for voice input"}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className="font-mono-tabular text-slate-900 dark:text-slate-100">
                  {formatDuration(elapsedSeconds)}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Shortcut: Ctrl+M / Cmd+M
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <AudioWaveform
              analyserNode={analyserNode}
              isRecording={isRecording}
              isDark={isDark}
            />
          </div>
        </div>

        {/* Live Interim Buffer */}
        {(isRecording || interimText || sourceInterimText) && (
          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Live buffer</span>
              {mode === "en_to_ta" && sourceInterimText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate text-slate-600 dark:text-slate-300">
                    Heard: “{sourceInterimText}”
                  </span>
                </>
              )}
            </div>
            <p
              className={`mt-1 min-h-6 text-slate-800 dark:text-slate-200 ${
                fontStyle === "serif" ? "font-tamil-serif" : "font-tamil-sans"
              }`}
            >
              {interimText || (isRecording ? "Listening for Tamil speech..." : "")}
            </p>
          </div>
        )}

        {/* Error Banner */}
        {activeError && (
          <div
            role="alert"
            className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            <span>{activeError}</span>
            <button
              type="button"
              onClick={() => {
                clearError();
                setAiError(null);
              }}
              aria-label="Dismiss error"
              className="rounded p-1 hover:bg-red-100 dark:hover:bg-red-900/50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Quick Tamil Phrase Bar & Font Size Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-slate-500 dark:text-slate-400">
              Quick insert:
            </span>
            {TAMIL_PUNCTUATION_SNIPPETS.map((item) => (
              <button
                key={item.label}
                type="button"
                title={item.meaning}
                onClick={() => insertSnippet(item.label)}
                className={`rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 ${
                  fontStyle === "serif" ? "font-tamil-serif" : "font-tamil-sans"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900">
            {([18, 22, 28] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontSize(sz)}
                className={`rounded-md px-2 py-1 text-xs font-mono-tabular transition-colors ${
                  fontSize === sz
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                {sz}px
              </button>
            ))}
          </div>
        </div>

        {/* Primary Tamil Manuscript Editor */}
        <div className="mt-3 flex flex-1 flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40">
          <textarea
            ref={textareaRef}
            value={document.tamilText}
            onChange={(e) => onUpdateDocument({ tamilText: e.target.value })}
            placeholder="தொடங்குவதற்கு 'Start Dictation' பொத்தானை அழுத்தித் தமிழில் பேசுங்கள், அல்லது நேரடியாகத் தட்டச்சு செய்யுங்கள்..."
            aria-label="Tamil script transcript editor"
            style={{ fontSize: `${fontSize}px`, lineHeight: 1.85 }}
            className={`min-h-[300px] w-full flex-1 resize-none rounded-t-xl bg-transparent p-6 text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-600 ${
              fontStyle === "serif" ? "font-tamil-serif" : "font-tamil-sans"
            }`}
          />

          {/* Bottom Metrics & Actions Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              <span>{metrics.words} words</span>
              <span aria-hidden="true">·</span>
              <span>{metrics.graphemes} syllables</span>
              <span aria-hidden="true">·</span>
              <span>{metrics.characters} chars</span>
              {metrics.readMinutes > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{metrics.readMinutes} min read</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!document.tamilText.trim() || Boolean(aiBusyAction)}
                onClick={() => void runTamilConversion("polish_formal")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {aiBusyAction === "polish_formal" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>Formalize Tamil</span>
              </button>

              <button
                type="button"
                disabled={!document.tamilText.trim() || Boolean(aiBusyAction)}
                onClick={() => void runTamilConversion("polish_spoken")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {aiBusyAction === "polish_spoken" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>Natural Spoken</span>
              </button>

              <button
                type="button"
                disabled={!document.tamilText.trim() || Boolean(aiBusyAction)}
                onClick={() => void runTamilConversion("romanize_gloss")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {aiBusyAction === "romanize_gloss" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Languages className="h-3.5 w-3.5" />
                )}
                <span>Phonetic & Gloss</span>
              </button>

              <button
                type="button"
                disabled={!document.tamilText.trim() || (Boolean(aiBusyAction) && aiBusyAction !== "tts")}
                onClick={() => void handlePlayTts()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {aiBusyAction === "tts" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span>{isPlayingTts ? "Stop Audio" : "Listen"}</span>
              </button>

              <button
                type="button"
                disabled={!document.tamilText.trim()}
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-green-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!document.tamilText.trim()}
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export .TXT</span>
              </button>

              <button
                type="button"
                disabled={!document.tamilText.trim()}
                onClick={() => {
                  onUpdateDocument({
                    tamilText: "",
                    romanization: "",
                    englishMeaning: "",
                  });
                  setGlossResult(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 whitespace-nowrap shrink-0 transition-colors hover:text-red-600 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-red-400"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>
        </div>

        {/* Phonetic Romanization & English Gloss Drawer */}
        {glossResult && (glossResult.romanization || glossResult.englishMeaning) && (
          <div className="mt-4 grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5 md:grid-cols-2 dark:border-slate-800 dark:bg-slate-900/50">
            <div>
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Phonetic Romanization
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {glossResult.romanization || "—"}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                English Meaning
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {glossResult.englishMeaning || "—"}
              </p>
              {glossResult.notes && (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {glossResult.notes}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
