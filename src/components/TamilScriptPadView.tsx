import { useState } from "react";
import { ArrowRight, Check, Copy } from "lucide-react";
import type { TamilFontStyle } from "../types/tamil";
import {
  TAMIL_AYUTHAM,
  TAMIL_CONSONANT_BASES,
  TAMIL_GRANTHA,
  TAMIL_VOWEL_SIGNS,
  TAMIL_VOWELS,
} from "../utils/tamilHelpers";

interface TamilScriptPadViewProps {
  fontStyle: TamilFontStyle;
  onInsertIntoActive: (char: string) => void;
  onGoToStudio: () => void;
}

export function TamilScriptPadView({
  fontStyle,
  onInsertIntoActive,
  onGoToStudio,
}: TamilScriptPadViewProps) {
  const [scratchpad, setScratchpad] = useState("");
  const [lastInserted, setLastInserted] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fontClass = fontStyle === "serif" ? "font-tamil-serif" : "font-tamil-sans";

  const handleCharacterClick = (char: string) => {
    setScratchpad((prev) => `${prev}${char}`);
    setLastInserted(char);
  };

  const handleCopyScratchpad = async () => {
    if (!scratchpad) return;
    await navigator.clipboard.writeText(scratchpad);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-6 py-8 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Tamil Script Character Pad
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Click any Uyir (vowel), Mei (consonant), or Uyirmei (syllable) character to compose words or insert directly into your active dictation manuscript.
            </p>
          </div>
          {lastInserted && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Selected: <strong className={`text-sm text-slate-900 dark:text-white ${fontClass}`}>{lastInserted}</strong>
            </span>
          )}
        </div>

        {/* Compose Scratchpad Bar */}
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60">
          <input
            type="text"
            value={scratchpad}
            onChange={(e) => setScratchpad(e.target.value)}
            placeholder="Click characters below to compose Tamil text..."
            aria-label="Tamil script scratchpad"
            className={`min-w-[260px] flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-lg text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 ${fontClass}`}
          />
          <button
            type="button"
            onClick={() => setScratchpad((p) => p + " ")}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Space
          </button>
          <button
            type="button"
            onClick={() => setScratchpad((p) => Array.from(p).slice(0, -1).join(""))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Backspace
          </button>
          <button
            type="button"
            disabled={!scratchpad}
            onClick={() => void handleCopyScratchpad()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
            disabled={!scratchpad}
            onClick={() => {
              onInsertIntoActive(scratchpad);
              setScratchpad("");
              onGoToStudio();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-45 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <span>Insert into Studio</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Vowels & Grantha */}
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Uyir Ezhuthukkal — Vowels (12) & Ayutha Ezhuthu (1)
            </h2>
            <div className="mt-2.5 grid grid-cols-6 gap-2 sm:grid-cols-13">
              {TAMIL_VOWELS.map((v) => (
                <button
                  key={v.char}
                  type="button"
                  onClick={() => handleCharacterClick(v.char)}
                  title={v.name}
                  className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white py-2.5 transition-colors hover:border-blue-600 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
                >
                  <span className={`text-lg font-medium text-slate-900 dark:text-slate-100 ${fontClass}`}>
                    {v.char}
                  </span>
                  <span className="mt-0.5 text-[10px] text-slate-400 font-mono-tabular">
                    {v.phonetic}
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleCharacterClick(TAMIL_AYUTHAM.char)}
                title={TAMIL_AYUTHAM.name}
                className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white py-2.5 transition-colors hover:border-blue-600 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
              >
                <span className={`text-lg font-medium text-slate-900 dark:text-slate-100 ${fontClass}`}>
                  {TAMIL_AYUTHAM.char}
                </span>
                <span className="mt-0.5 text-[10px] text-slate-400 font-mono-tabular">
                  {TAMIL_AYUTHAM.phonetic}
                </span>
              </button>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Grantha Letters (6)
            </h2>
            <div className="mt-2.5 grid grid-cols-6 gap-2">
              {TAMIL_GRANTHA.map((g) => (
                <button
                  key={g.char}
                  type="button"
                  onClick={() => handleCharacterClick(g.char)}
                  className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white py-2.5 transition-colors hover:border-blue-600 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
                >
                  <span className={`text-lg font-medium text-slate-900 dark:text-slate-100 ${fontClass}`}>
                    {g.char}
                  </span>
                  <span className="mt-0.5 text-[10px] text-slate-400 font-mono-tabular">
                    {g.phonetic}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Complete 18x13 Uyirmei & Mei Syllabary Matrix */}
        <div className="mt-8">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Mei & Uyirmei Syllabary Matrix (18 × 13)
          </h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full border-collapse text-center">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  <th className="px-2 py-2 font-medium">Mei</th>
                  {TAMIL_VOWELS.map((v) => (
                    <th key={v.char} className={`px-2 py-2 font-medium ${fontClass}`}>
                      {v.char}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {TAMIL_CONSONANT_BASES.map((cons) => (
                  <tr key={cons.base} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                    <td className="border-r border-slate-200 bg-slate-50/50 p-1 dark:border-slate-800 dark:bg-slate-900/50">
                      <button
                        type="button"
                        onClick={() => handleCharacterClick(cons.mei)}
                        className={`w-full rounded py-1.5 text-base font-semibold text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40 ${fontClass}`}
                      >
                        {cons.mei}
                      </button>
                    </td>
                    {TAMIL_VOWEL_SIGNS.map((vs, idx) => {
                      const syllable = `${cons.base}${vs.sign}`;
                      return (
                        <td key={idx} className="p-1">
                          <button
                            type="button"
                            onClick={() => handleCharacterClick(syllable)}
                            className={`w-full rounded py-1.5 text-base text-slate-900 transition-colors hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 ${fontClass}`}
                          >
                            {syllable}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
