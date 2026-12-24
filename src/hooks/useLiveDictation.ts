import { useCallback, useEffect, useRef, useState } from "react";
import type { DictationMode } from "../types/tamil";

interface UseLiveDictationOptions {
  mode: DictationMode;
  onCommitText: (text: string, appendSpace?: boolean) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function downsampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === 16000) return input;
  const ratio = inputSampleRate / 16000;
  const outputLength = Math.floor(input.length / ratio);
  const output = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    output[i] = s0 + (s1 - s0) * frac;
  }
  return output;
}

function float32ToBase64Pcm16(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function useLiveDictation({ mode, onCommitText }: UseLiveDictationOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [sourceInterimText, setSourceInterimText] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);

  const onCommitRef = useRef(onCommitText);
  onCommitRef.current = onCommitText;

  const modeRef = useRef(mode);
  modeRef.current = mode;

  const isRecordingRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const timerRef = useRef<number | null>(null);

  const cleanup = useCallback(() => {
    isRecordingRef.current = false;
    setIsRecording(false);
    setIsConnecting(false);
    setInterimText("");
    setSourceInterimText("");
    setAnalyserNode(null);

    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }

    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      processorRef.current = null;
    }

    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // Ignore close errors
      }
      audioCtxRef.current = null;
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore close errors
      }
      wsRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    cleanup();
  }, [cleanup]);

  const start = useCallback(async () => {
    if (isRecordingRef.current) return;
    setError(null);
    setInterimText("");
    setSourceInterimText("");
    setElapsedSeconds(0);
    setIsConnecting(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      const audioCtx = new AudioContext({ sampleRate: 16000 });
      audioCtxRef.current = audioCtx;
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      setAnalyserNode(analyser);

      const currentMode = modeRef.current;

      if (currentMode === "browser_tamil") {
        const win = window as unknown as {
          SpeechRecognition?: new () => BrowserSpeechRecognition;
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        };
        const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (!SpeechRec) {
          cleanup();
          setError(
            "Browser SpeechRecognition is not available in this browser. Please select Tamil Voice (Gemini Live) mode."
          );
          return;
        }

        const rec = new SpeechRec();
        rec.lang = "ta-IN";
        rec.continuous = true;
        rec.interimResults = true;

        rec.onresult = (event) => {
          let interim = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            const transcript = result[0]?.transcript ?? "";
            if (result.isFinal) {
              if (transcript.trim()) {
                onCommitRef.current(transcript.trim(), true);
              }
            } else {
              interim += transcript;
            }
          }
          setInterimText(interim);
        };

        rec.onerror = (ev) => {
          if (ev.error === "not-allowed") {
            setError("Microphone permission denied. Please allow microphone access.");
            cleanup();
          } else if (ev.error !== "no-speech" && ev.error !== "aborted") {
            setError(`Browser speech error: ${ev.error}`);
          }
        };

        rec.onend = () => {
          if (isRecordingRef.current) {
            try {
              rec.start();
            } catch {
              cleanup();
            }
          }
        };

        recognitionRef.current = rec;
        rec.start();
        isRecordingRef.current = true;
        setIsConnecting(false);
        setIsRecording(true);
        timerRef.current = window.setInterval(() => {
          setElapsedSeconds((s) => s + 1);
        }, 1000);
        return;
      }

      // Gemini Live WebSocket Bridge
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/api/live?mode=${encodeURIComponent(
        currentMode
      )}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      // Silent sink so ScriptProcessor executes without playing mic audio back
      const muteGain = audioCtx.createGain();
      muteGain.gain.value = 0;
      source.connect(processor);
      processor.connect(muteGain);
      muteGain.connect(audioCtx.destination);

      ws.onopen = () => {
        // Wait for server "ready" message or start streaming immediately once open
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "ready") {
            isRecordingRef.current = true;
            setIsConnecting(false);
            setIsRecording(true);
            timerRef.current = window.setInterval(() => {
              setElapsedSeconds((s) => s + 1);
            }, 1000);
          } else if (msg.type === "interim") {
            setInterimText(msg.text ?? "");
          } else if (msg.type === "source_interim") {
            setSourceInterimText((prev) => {
              const incoming = msg.text ?? "";
              return prev.length > 160 ? incoming : `${prev}${incoming}`;
            });
          } else if (msg.type === "final") {
            const committed = (msg.text ?? "").trim();
            setInterimText("");
            if (committed) {
              onCommitRef.current(committed, true);
            }
          } else if (msg.type === "turn_complete") {
            setSourceInterimText("");
          } else if (msg.type === "error") {
            setError(msg.message || "Live dictation encountered an error.");
            cleanup();
          } else if (msg.type === "closed") {
            if (isRecordingRef.current) {
              cleanup();
            }
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      ws.onerror = () => {
        setError("Unable to connect to the live transcription service.");
        cleanup();
      };

      ws.onclose = () => {
        if (isRecordingRef.current) {
          cleanup();
        }
      };

      processor.onaudioprocess = (e) => {
        if (!isRecordingRef.current || ws.readyState !== WebSocket.OPEN) return;
        const raw = e.inputBuffer.getChannelData(0);
        const pcm16k = downsampleTo16k(raw, audioCtx.sampleRate);
        const base64 = float32ToBase64Pcm16(pcm16k);
        ws.send(JSON.stringify({ type: "audio", data: base64 }));
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not access microphone.";
      setError(
        msg.includes("Permission") || msg.includes("NotAllowed")
          ? "Microphone access was denied. Please enable microphone permissions in your browser."
          : msg
      );
      cleanup();
    }
  }, [cleanup]);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    isRecording,
    isConnecting,
    interimText,
    sourceInterimText,
    elapsedSeconds,
    error,
    analyserNode,
    start,
    stop,
    clearError: () => setError(null),
  };
}
