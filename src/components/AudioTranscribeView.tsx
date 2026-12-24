import { useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  FileAudio,
  Loader2,
  Mic,
  Square,
  Upload,
} from "lucide-react";
import type { AudioTranscriptionResult, TamilFontStyle } from "../types/tamil";
import { downloadTextFile, formatDuration } from "../utils/tamilHelpers";

interface AudioTranscribeViewProps {
  fontStyle: TamilFontStyle;
  onSendToStudio: (tamilText: string, title: string, romanization?: string, englishMeaning?: string) => void;
}

export function AudioTranscribeView({
  fontStyle,
  onSendToStudio,
}: AudioTranscribeViewProps) {
  const [sourceMode, setSourceMode] = useState<"tamil" | "english_to_tamil">("tamil");
  const [register, setRegister] = useState<"natural" | "formal">("natural");
  const [file, setFile] = useState<File | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [isRecordingMemo, setIsRecordingMemo] = useState(false);
  const [memoSeconds, setMemoSeconds] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AudioTranscriptionResult | null>(null);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const memoChunksRef = useRef<BlobPart[]>([]);
  const memoTimerRef = useRef<number | null>(null);

  const assignAudioFile = (selected: File) => {
    if (selected.size > 20 * 1024 * 1024) {
      setError("Audio file exceeds the 20 MB limit.");
      return;
    }
    setError(null);
    setResult(null);
    setFile(selected);
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioPreviewUrl(URL.createObjectURL(selected));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) assignAudioFile(selected);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) assignAudioFile(dropped);
  };

  const toggleMemoRecorder = async () => {
    if (isRecordingMemo && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingMemo(false);
      if (memoTimerRef.current !== null) {
        window.clearInterval(memoTimerRef.current);
        memoTimerRef.current = null;
      }
      return;
    }

    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      memoChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) memoChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        for (const track of stream.getTracks()) track.stop();
        const blob = new Blob(memoChunksRef.current, { type: "audio/webm" });
        const recordedFile = new File([blob], `voice-memo-${Date.now()}.webm`, {
          type: "audio/webm",
        });
        assignAudioFile(recordedFile);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecordingMemo(true);
      setMemoSeconds(0);
      memoTimerRef.current = window.setInterval(() => {
        setMemoSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError("Microphone access denied. Please allow microphone access to record a clip.");
    }
  };

  const handleTranscribe = async () => {
    if (!file || isProcessing) return;
    setIsProcessing(true);
    setError(null);

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
      }
      const audioBase64 = btoa(binary);

      const res = await fetch("/api/transcribe-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType: file.type || "audio/webm",
          sourceMode,
          register,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Transcription failed.");
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to transcribe audio.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.tamilText) return;
    await navigator.clipboard.writeText(result.tamilText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-950">
      <div className="mx-auto max-w-5xl px-6 py-8 lg:px-10">
        <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Audio File to Tamil Script Transcription
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload a pre-recorded voice note, interview, or lecture, or record a quick clip to generate clean Tamil Unicode script with phonetic reading and segment breakdown.
          </p>
        </div>

        {/* Upload & Configuration Panel */}
        <div className="mt-6 grid gap-6 lg:grid-cols-5 items-stretch">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="flex flex-col justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 lg:col-span-3 dark:border-slate-700 dark:bg-slate-900/60"
          >
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
                  <FileAudio className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {file ? file.name : "Drop an audio file here"}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {file
                      ? `${(file.size / (1024 * 1024)).toFixed(2)} MB · ${file.type || "audio"}`
                      : "Supports MP3, WAV, WebM, M4A, OGG up to 20 MB"}
                  </p>
                </div>
              </div>

              {audioPreviewUrl && (
                <audio
                  controls
                  src={audioPreviewUrl}
                  className="mt-4 w-full h-10"
                />
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Choose Audio File</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleMemoRecorder()}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  isRecordingMemo
                    ? "bg-red-600 text-white hover:bg-red-700"
                    : "border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                {isRecordingMemo ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop Clip ({formatDuration(memoSeconds)})</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    <span>Record Quick Clip</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Options & Run CTA */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Spoken Source Language
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setSourceMode("tamil")}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                      sourceMode === "tamil"
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Tamil / Tanglish
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceMode("english_to_tamil")}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                      sourceMode === "english_to_tamil"
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    English → Tamil
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Tamil Writing Register
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setRegister("natural")}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                      register === "natural"
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Natural Spoken
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegister("formal")}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                      register === "formal"
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Formal Literary
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={!file || isProcessing}
              onClick={() => void handleTranscribe()}
              className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-blue-800 disabled:opacity-45 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Transcribing Audio...</span>
                </>
              ) : (
                <span>Transcribe to Tamil Script</span>
              )}
            </button>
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

        {/* Populated Transcription Results */}
        {result && (
          <div className="mt-8 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/40">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Tamil Unicode Script
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-green-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Tamil</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `tamil-audio-transcript-${Date.now()}.txt`,
                        result.tamilText
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export .TXT</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToStudio(
                        result.tamilText,
                        file?.name.replace(/\.[^/.]+$/, "") || "Audio Transcript",
                        result.romanization,
                        result.englishMeaning
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <span>Open in Studio</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p
                className={`mt-4 text-lg leading-loose text-slate-900 dark:text-slate-100 ${
                  fontStyle === "serif" ? "font-tamil-serif" : "font-tamil-sans"
                }`}
              >
                {result.tamilText}
              </p>

              <div className="mt-6 grid gap-4 border-t border-slate-200 pt-4 md:grid-cols-2 dark:border-slate-800">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Phonetic Reading
                  </h3>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                    {result.romanization}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    English Meaning
                  </h3>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                    {result.englishMeaning}
                  </p>
                </div>
              </div>
            </div>

            {result.segments.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40">
                <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Sentence-by-Sentence Breakdown
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                        <th className="px-5 py-2.5 font-medium w-12 font-mono-tabular">#</th>
                        <th className="px-5 py-2.5 font-medium">Tamil Script</th>
                        <th className="px-5 py-2.5 font-medium">Phonetic</th>
                        <th className="px-5 py-2.5 font-medium">English</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {result.segments.map((seg, idx) => (
                        <tr
                          key={idx}
                          className="hover:bg-slate-50/60 dark:hover:bg-slate-900/60"
                        >
                          <td className="px-5 py-3 text-xs text-slate-400 font-mono-tabular">
                            {String(idx + 1).padStart(2, "0")}
                          </td>
                          <td
                            className={`px-5 py-3 text-slate-900 dark:text-slate-100 ${
                              fontStyle === "serif"
                                ? "font-tamil-serif"
                                : "font-tamil-sans"
                            }`}
                          >
                            {seg.tamil}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                            {seg.phonetic}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                            {seg.english}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
