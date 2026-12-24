import { useState } from "react";
import { ArrowRight, Check, Copy, Loader2, Volume2 } from "lucide-react";
import type { TamilConversionResult, TamilFontStyle } from "../types/tamil";

interface TanglishConverterViewProps {
  fontStyle: TamilFontStyle;
  onSendToStudio: (tamilText: string, title: string, romanization?: string, englishMeaning?: string) => void;
}

type ConvertAction =
  | "transliterate"
  | "translate_en_to_ta"
  | "polish_formal"
  | "polish_spoken";

const CONVERSION_MODES: { id: ConvertAction; label: string }[] = [
  { id: "transliterate", label: "Tanglish → தமிழ்" },
  { id: "translate_en_to_ta", label: "English → தமிழ்" },
  { id: "polish_formal", label: "Formalize தமிழ்" },
  { id: "polish_spoken", label: "Conversational தமிழ்" },
];

const QUICK_EXAMPLES: { label: string; text: string; action: ConvertAction }[] = [
  {
    label: "Greeting (Tanglish)",
    text: "Vanakkam nanba, inru kaalai vanilai migavum nandraga ulladhu. Eppadi irukkeenga?",
    action: "transliterate",
  },
  {
    label: "Meeting Note (English)",
    text: "Please send the updated project schedule before tomorrow afternoon.",
    action: "translate_en_to_ta",
  },
  {
    label: "Formalize Spoken Tamil",
    text: "நான் நாளைக்கு காலைல ஆபீஸ் வந்துட்டு உங்கள பாக்கறேன், கொஞ்சம் வெயிட் பண்ணுங்க.",
    action: "polish_formal",
  },
];

export function TanglishConverterView({
  fontStyle,
  onSendToStudio,
}: TanglishConverterViewProps) {
  const [inputText, setInputText] = useState("");
  const [action, setAction] = useState<ConvertAction>("transliterate");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TamilConversionResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [playingTts, setPlayingTts] = useState(false);

  const handleConvert = async (overrideText?: string, overrideAction?: ConvertAction) => {
    const textToProcess = (overrideText ?? inputText).trim();
    const activeAction = overrideAction ?? action;
    if (!textToProcess || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/tamil/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textToProcess, action: activeAction }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Conversion failed.");
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conversion failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.tamilText) return;
    await navigator.clipboard.writeText(result.tamilText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleListen = async () => {
    if (!result?.tamilText || playingTts) return;
    setPlayingTts(true);
    setError(null);
    try {
      const res = await fetch("/api/tamil/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: result.tamilText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "TTS failed.");
      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      audio.onended = () => setPlayingTts(false);
      audio.onerror = () => setPlayingTts(false);
      await audio.play();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to play audio.");
      setPlayingTts(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-6 py-8 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Tanglish & Language to Tamil Script Converter
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Type phonetic Romanized Tamil, English sentences, or colloquial Tamil to convert into clean Tamil Unicode script with grammar notes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
            {CONVERSION_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAction(m.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  action === m.id
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Example Starters */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">Try sample:</span>
          {QUICK_EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                setInputText(ex.text);
                setAction(ex.action);
                void handleConvert(ex.text, ex.action);
              }}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {ex.label}
            </button>
          ))}
        </div>

        {/* Split Workbench */}
        <div className="mt-4 grid gap-6 lg:grid-cols-2 items-stretch">
          {/* Input Pane */}
          <div className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Source Input
              </span>
              <span className="text-xs text-slate-400 font-mono-tabular">
                {inputText.length} chars
              </span>
            </div>
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Type Romanized Tamil (e.g. 'naan nalaikku chennai pogiren'), English, or spoken Tamil..."
              className="min-h-[260px] flex-1 resize-none bg-transparent p-5 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-600"
            />
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setInputText("");
                  setResult(null);
                }}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Clear input
              </button>
              <button
                type="button"
                disabled={!inputText.trim() || loading}
                onClick={() => void handleConvert()}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-blue-800 disabled:opacity-45 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Converting...</span>
                  </>
                ) : (
                  <span>Convert to Tamil Script</span>
                )}
              </button>
            </div>
          </div>

          {/* Output Pane */}
          <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Tamil Unicode Output
              </span>
              {result && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleListen()}
                    disabled={playingTts}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>{playingTts ? "Playing..." : "Listen"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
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
                </div>
              )}
            </div>

            <div className="flex-1 p-5">
              {result ? (
                <div className="space-y-5">
                  <p
                    className={`text-xl leading-loose text-slate-900 dark:text-slate-100 ${
                      fontStyle === "serif" ? "font-tamil-serif" : "font-tamil-sans"
                    }`}
                  >
                    {result.tamilText}
                  </p>

                  <div className="space-y-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
                    <div>
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        Phonetic Romanization:
                      </span>
                      <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300">
                        {result.romanization}
                      </p>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        English Meaning:
                      </span>
                      <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300">
                        {result.englishMeaning}
                      </p>
                    </div>
                    {result.notes && (
                      <div>
                        <span className="font-semibold text-slate-500 dark:text-slate-400">
                          Notes:
                        </span>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {result.notes}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex h-full min-h-[220px] items-center justify-center text-center">
                  <p className="max-w-xs text-xs text-slate-400 dark:text-slate-500">
                    Converted Tamil Unicode script, phonetic reading, and translation notes will appear here.
                  </p>
                </div>
              )}
            </div>

            {result && (
              <div className="flex justify-end border-t border-slate-200 px-5 py-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    onSendToStudio(
                      result.tamilText,
                      "Converted Tamil Script",
                      result.romanization,
                      result.englishMeaning
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <span>Append to Studio Transcript</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
